import { useState, useMemo } from 'react';
import type { Collection } from '../types';

interface CollectionManagerProps {
  isOpen: boolean;
  onClose: () => void;
  collections: Collection[];
  onCreateCollection: (data: { name: string; description: string; color: string; parentId?: string }) => Promise<void>;
  onUpdateCollection: (id: string, data: { name: string; description: string; color: string; parentId?: string }) => Promise<void>;
  onDeleteCollection: (id: string) => Promise<void>;
}

interface TreeNode extends Collection {
  children: TreeNode[];
  level: number;
}

export default function CollectionManager({
  isOpen,
  onClose,
  collections,
  onCreateCollection,
  onUpdateCollection,
  onDeleteCollection
}: CollectionManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creatingParentId, setCreatingParentId] = useState<string | undefined>(undefined);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState({ name: '', description: '', color: '#1E9BEF' });

  // Construir árbol jerárquico
  const collectionTree = useMemo(() => {
    const buildTree = (parentId: string | undefined, level: number = 0): TreeNode[] => {
      return collections
        .filter(c => c.parentId === parentId)
        .map(c => ({
          ...c,
          level,
          children: buildTree(c.id, level + 1)
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
    };
    return buildTree(undefined);
  }, [collections]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    if (editingId) {
      await onUpdateCollection(editingId, {
        ...formData,
        parentId: creatingParentId
      });
      setEditingId(null);
    } else {
      await onCreateCollection({
        ...formData,
        parentId: creatingParentId
      });
    }

    setFormData({ name: '', description: '', color: '#1E9BEF' });
    setShowCreateForm(false);
    setCreatingParentId(undefined);
  };

  const handleEdit = (collection: Collection) => {
    setEditingId(collection.id);
    setFormData({
      name: collection.name,
      description: collection.description || '',
      color: collection.color || '#1E9BEF'
    });
    setCreatingParentId(collection.parentId);
    setShowCreateForm(true);
  };

  const handleDelete = async (id: string) => {
    // Verificar si tiene hijos
    const hasChildren = collections.some(c => c.parentId === id);
    if (hasChildren) {
      alert('No puedes eliminar una colección que tiene subcolecciones');
      return;
    }

    if (confirm('¿Estás seguro de que deseas eliminar esta colección?')) {
      await onDeleteCollection(id);
    }
  };

  const renderTree = (nodes: TreeNode[]) => {
    return nodes.map(node => (
      <div key={node.id} className="mb-1">
        <div
          className={`flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-raised/50 transition-colors group`}
          style={{ paddingLeft: `${node.level * 24 + 12}px` }}
        >
          <div
            className="w-3 h-3 rounded-full flex-shrink-0"
            style={{ backgroundColor: node.color || '#1E9BEF' }}
          />
          <svg className="w-4 h-4 text-muted flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
          </svg>
          <div className="flex-1 min-w-0">
            <div className="font-medium text-ink truncate">{node.name}</div>
            {node.description && (
              <div className="text-xs text-muted truncate">{node.description}</div>
            )}
          </div>
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={() => {
                setCreatingParentId(node.id);
                setShowCreateForm(true);
                setEditingId(null);
                setFormData({ name: '', description: '', color: '#1E9BEF' });
              }}
              className="p-1.5 hover:bg-line rounded text-muted hover:text-accent-ink"
              title="Agregar subcolección"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
            <button
              onClick={() => handleEdit(node)}
              className="p-1.5 hover:bg-line rounded text-muted hover:text-warn"
              title="Editar"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
            <button
              onClick={() => handleDelete(node.id)}
              className="p-1.5 hover:bg-line rounded text-muted hover:text-danger"
              title="Eliminar"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </div>
        {node.children.length > 0 && renderTree(node.children)}
      </div>
    ));
  };

  if (!isOpen) return null;

  const parentCollection = creatingParentId ? collections.find(c => c.id === creatingParentId) : null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-surface rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col border border-line">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-line">
          <div>
            <h2 className="text-xl font-bold text-ink">Gestión de Colecciones</h2>
            <p className="text-sm text-muted mt-1">Organiza tus colecciones y subcolecciones</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-raised rounded-lg transition-colors"
          >
            <svg className="w-5 h-5 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Botón crear colección principal */}
          {!showCreateForm && (
            <button
              onClick={() => {
                setShowCreateForm(true);
                setCreatingParentId(undefined);
                setEditingId(null);
                setFormData({ name: '', description: '', color: '#1E9BEF' });
              }}
              className="w-full mb-4 px-4 py-3 bg-accent hover:bg-accent-hover text-on-accent font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Nueva Colección Principal
            </button>
          )}

          {/* Formulario de creación/edición */}
          {showCreateForm && (
            <form onSubmit={handleSubmit} className="mb-6 p-4 bg-raised/50 rounded-lg border border-line-strong">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-medium text-ink">
                  {editingId ? 'Editar Colección' : parentCollection ? `Nueva Subcolección en "${parentCollection.name}"` : 'Nueva Colección'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateForm(false);
                    setEditingId(null);
                    setCreatingParentId(undefined);
                    setFormData({ name: '', description: '', color: '#1E9BEF' });
                  }}
                  className="text-muted hover:text-ink"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-ink-2 mb-2">Nombre *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 bg-surface border border-line-strong rounded-lg text-ink placeholder-muted focus:outline-none focus:border-signal"
                    placeholder="Nombre de la colección"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-ink-2 mb-2">Descripción</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-3 py-2 bg-surface border border-line-strong rounded-lg text-ink placeholder-muted focus:outline-none focus:border-signal resize-none"
                    rows={2}
                    placeholder="Descripción opcional"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-ink-2 mb-2">Color</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={formData.color}
                      onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                      className="w-12 h-10 rounded cursor-pointer"
                    />
                    <input
                      type="text"
                      value={formData.color}
                      onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                      className="flex-1 px-3 py-2 bg-surface border border-line-strong rounded-lg text-ink focus:outline-none focus:border-signal"
                      placeholder="#1E9BEF"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-2 mt-4">
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-accent hover:bg-accent-hover text-on-accent font-medium rounded-lg transition-colors"
                >
                  {editingId ? 'Guardar Cambios' : 'Crear Colección'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateForm(false);
                    setEditingId(null);
                    setCreatingParentId(undefined);
                    setFormData({ name: '', description: '', color: '#1E9BEF' });
                  }}
                  className="px-4 py-2 bg-line hover:bg-line-strong text-ink font-medium rounded-lg transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}

          {/* Árbol de colecciones */}
          <div className="bg-raised/30 rounded-lg border border-line p-4">
            {collectionTree.length > 0 ? (
              <div className="space-y-1">
                {renderTree(collectionTree)}
              </div>
            ) : (
              <div className="text-center py-12 text-muted">
                <svg className="w-16 h-16 mx-auto mb-4 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                </svg>
                <p className="text-sm">No hay colecciones creadas</p>
                <p className="text-xs text-muted mt-1">Crea tu primera colección para comenzar</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
