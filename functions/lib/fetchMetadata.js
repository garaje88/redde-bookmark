import * as https from 'firebase-functions/v2/https';
import * as firestore from 'firebase-functions/v2/firestore';
import * as cheerio from 'cheerio';
import { initializeApp, getApps } from 'firebase-admin/app';
import { FieldValue } from 'firebase-admin/firestore';
import { safeFetch, isSafeHttpUrl, UnsafeUrlError } from './safeFetch.js';
// Inicializar Firebase Admin si no está inicializado
if (!getApps().length) {
    initializeApp();
}
const MAX_URL_LENGTH = 2048;
const googleFavicon = (url) => `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=32`;
const screenshotFor = (url) => `https://image.thum.io/get/width/800/crop/600/${encodeURIComponent(url)}`;
// Resuelve una URL relativa de la página y solo la acepta si es http(s)
function resolveHttpUrl(value, base) {
    if (!value)
        return '';
    try {
        const resolved = new URL(value, base);
        return resolved.protocol === 'http:' || resolved.protocol === 'https:' ? resolved.toString() : '';
    }
    catch {
        return '';
    }
}
function extractMetadata(html, pageUrl) {
    const $ = cheerio.load(html);
    const favicon = $('link[rel="icon"]').attr('href') || $('link[rel="shortcut icon"]').attr('href') || '/favicon.ico';
    return {
        title: ($('meta[property="og:title"]').attr('content') || $('title').text() || '').trim(),
        description: ($('meta[name="description"]').attr('content') || $('meta[property="og:description"]').attr('content') || '').trim(),
        ogImage: resolveHttpUrl($('meta[property="og:image"]').attr('content'), pageUrl),
        faviconUrl: resolveHttpUrl(favicon, pageUrl) || googleFavicon(pageUrl)
    };
}
/**
 * Función callable para obtener metadata de una URL (solo usuarios autenticados)
 */
export const fetchMetadata = https.onCall({ timeoutSeconds: 30, memory: '256MiB', maxInstances: 10 }, async (req) => {
    if (!req.auth)
        throw new https.HttpsError('unauthenticated', 'Debes iniciar sesión');
    const url = req.data?.url;
    if (typeof url !== 'string' || url.length > MAX_URL_LENGTH || !isSafeHttpUrl(url)) {
        throw new https.HttpsError('invalid-argument', 'URL no permitida');
    }
    try {
        const { body, finalUrl } = await safeFetch(url);
        const meta = extractMetadata(body, finalUrl);
        return {
            title: meta.title || url,
            description: meta.description,
            faviconUrl: meta.faviconUrl,
            screenshotUrl: screenshotFor(url),
            ogImage: meta.ogImage
        };
    }
    catch (error) {
        if (error instanceof UnsafeUrlError) {
            throw new https.HttpsError('invalid-argument', 'URL no permitida');
        }
        // El detalle se queda en los logs; al cliente solo un mensaje genérico
        console.error('Error fetching metadata:', error);
        throw new https.HttpsError('internal', 'No se pudo obtener la metadata');
    }
});
/**
 * Trigger que enriquece automáticamente los bookmarks cuando se crean
 */
export const enrichBookmark = firestore.onDocumentCreated({ document: 'users/{uid}/bookmarks/{bookmarkId}', timeoutSeconds: 30, memory: '256MiB', maxInstances: 10 }, async (event) => {
    const snapshot = event.data;
    if (!snapshot)
        return;
    const data = snapshot.data();
    const { url, title, description, faviconUrl, screenshotUrl } = data;
    // Nunca hacer fetch de destinos no públicos o esquemas distintos de http(s)
    if (typeof url !== 'string' || url.length > MAX_URL_LENGTH || !isSafeHttpUrl(url)) {
        console.warn(`Bookmark ${snapshot.id} omitido: URL no permitida`);
        return;
    }
    // Si ya tiene metadata completa, no hacer nada
    if (title && title !== url && description && faviconUrl && screenshotUrl) {
        return;
    }
    try {
        const { body, finalUrl } = await safeFetch(url);
        const meta = extractMetadata(body, finalUrl);
        await snapshot.ref.update({
            title: meta.title || title || url,
            description: meta.description,
            faviconUrl: faviconUrl || meta.faviconUrl,
            screenshotUrl: screenshotUrl || screenshotFor(url),
            updatedAt: FieldValue.serverTimestamp()
        });
        console.log(`Bookmark enriched: ${snapshot.id}`);
    }
    catch (error) {
        console.error(`Error enriching bookmark ${snapshot.id}:`, error.message);
        // No lanzar error para evitar que falle el trigger
    }
});
