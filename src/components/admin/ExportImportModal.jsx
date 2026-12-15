import { useState } from 'react';
import { X, Download, Upload, AlertCircle, CheckCircle2, FileJson } from 'lucide-react';
import { createNotification } from '../../utils/notify';

const ExportImportModal = ({
  isOpen,
  onClose,
  onExport,
  onImport,
  type = 'products',
  selectedCount = 0,
  totalCount = 0,
  itemName = 'éléments'
}) => {
  const [activeTab, setActiveTab] = useState('export');
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importResults, setImportResults] = useState(null);
  const [exportAll, setExportAll] = useState(true);

  const handleExport = async () => {
    if (exportAll === false && selectedCount === 0) {
      alert('Veuillez sélectionner au moins un élément');
      return;
    }

    setIsExporting(true);
    try {
      const result = await onExport(!exportAll);
      createNotification(
        `${result.count} ${itemName} exportés avec succès`,
        'success',
        '/admin'
      );
      setTimeout(() => onClose(), 1500);
    } catch (error) {
      alert('Erreur lors de l\'export: ' + error.message);
    } finally {
      setIsExporting(false);
    }
  };

  const handleImport = async () => {
    if (!importFile) {
      alert('Veuillez sélectionner un fichier');
      return;
    }

    setIsImporting(true);
    try {
      const results = await onImport(importFile);
      setImportResults(results);
      createNotification(
        `${results.success} ${itemName} importés avec succès`,
        'success',
        '/admin'
      );
      setTimeout(() => {
        setImportFile(null);
        setImportResults(null);
        onClose();
      }, 2000);
    } catch (error) {
      alert('Erreur lors de l\'import: ' + error.message);
    } finally {
      setIsImporting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-2xl bg-white dark:bg-neutral-900 rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-black/5 dark:border-white/10 sticky top-0 bg-white dark:bg-neutral-900">
          <div>
            <h2 className="text-2xl font-black text-gray-900 dark:text-white uppercase tracking-tight">
              {type === 'products' ? 'Export/Import Produits' : 'Export/Import Catégories'}
            </h2>
            <p className="text-xs text-gray-500 font-bold mt-1 uppercase tracking-widest">
              Sauvegardez et restaurez tous vos {itemName} avec images
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 text-gray-400 flex-shrink-0 transition-all">
            <X size={20}/>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-black/5 dark:border-white/10 bg-gray-50/50 dark:bg-white/5 px-6">
          <button
            onClick={() => { setActiveTab('export'); setImportResults(null); }}
            className={`flex-1 py-4 font-black uppercase tracking-widest text-xs border-b-2 transition-all ${
              activeTab === 'export'
                ? 'border-dakora-green text-dakora-green'
                : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}>
            <Download className="inline-block mr-2" size={16}/>
            Exporter
          </button>
          <button
            onClick={() => { setActiveTab('import'); setImportResults(null); }}
            className={`flex-1 py-4 font-black uppercase tracking-widest text-xs border-b-2 transition-all ${
              activeTab === 'import'
                ? 'border-dakora-green text-dakora-green'
                : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}>
            <Upload className="inline-block mr-2" size={16}/>
            Importer
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          
          {/* EXPORT TAB */}
          {activeTab === 'export' && (
            <div className="space-y-6">
              {/* Info */}
              <div className="bg-dakora-green/10 border border-dakora-green/30 rounded-2xl p-4 flex gap-3">
                <AlertCircle className="text-dakora-green flex-shrink-0" size={20}/>
                <div>
                  <p className="font-bold text-gray-900 dark:text-white text-sm mb-1">
                    Sélectionner ce que vous voulez exporter
                  </p>
                  <p className="text-xs text-gray-600 dark:text-gray-300">
                    Les fichiers JSON contiendront TOUS les détails : images, variantes, traductions, et métadonnées.
                  </p>
                </div>
              </div>

              {/* Options */}
              <div className="space-y-4">
                <label className="flex items-center gap-4 p-4 bg-white dark:bg-white/5 rounded-2xl border-2 border-transparent hover:border-dakora-green cursor-pointer transition-all group">
                  <input
                    type="radio"
                    name="export"
                    checked={exportAll}
                    onChange={() => setExportAll(true)}
                    className="w-5 h-5 cursor-pointer accent-dakora-green"
                  />
                  <div className="flex-grow">
                    <p className="font-black text-gray-900 dark:text-white uppercase text-sm">
                      Exporter TOUS les {itemName}
                    </p>
                    <p className="text-xs text-gray-500 font-bold">
                      {totalCount} {itemName} au total
                    </p>
                  </div>
                  <FileJson className="text-dakora-green flex-shrink-0 group-hover:scale-110 transition-transform" size={24}/>
                </label>

                {selectedCount > 0 && (
                  <label className="flex items-center gap-4 p-4 bg-white dark:bg-white/5 rounded-2xl border-2 border-transparent hover:border-dakora-green cursor-pointer transition-all group">
                    <input
                      type="radio"
                      name="export"
                      checked={exportAll === false}
                      onChange={() => setExportAll(false)}
                      className="w-5 h-5 cursor-pointer accent-dakora-green"
                    />
                    <div className="flex-grow">
                      <p className="font-black text-gray-900 dark:text-white uppercase text-sm">
                        Exporter la sélection ({selectedCount})
                      </p>
                      <p className="text-xs text-gray-500 font-bold">
                        Uniquement les {itemName} cochés
                      </p>
                    </div>
                    <FileJson className="text-orange-500 flex-shrink-0 group-hover:scale-110 transition-transform" size={24}/>
                  </label>
                )}
              </div>

              {/* Détails d'export */}
              <div className="bg-gray-50 dark:bg-white/5 rounded-2xl p-4 space-y-2 text-xs font-bold">
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400 uppercase tracking-widest">À exporter:</span>
                  <span className="text-gray-900 dark:text-white">{exportAll ? totalCount : selectedCount} {itemName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400 uppercase tracking-widest">Format:</span>
                  <span className="text-gray-900 dark:text-white">JSON + Images Base64</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400 uppercase tracking-widest">Inclus:</span>
                  <span className="text-gray-900 dark:text-white">Tous les détails, images, métadonnées</span>
                </div>
              </div>

              {/* Button */}
              <button
                onClick={handleExport}
                disabled={isExporting}
                className="w-full py-4 bg-dakora-green hover:bg-green-700 disabled:opacity-50 text-white font-black uppercase tracking-widest rounded-2xl transition-all flex items-center justify-center gap-3 active:scale-95">
                {isExporting ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"/>
                    Exportation en cours...
                  </>
                ) : (
                  <>
                    <Download size={18}/>
                    Télécharger l'export
                  </>
                )}
              </button>
            </div>
          )}

          {/* IMPORT TAB */}
          {activeTab === 'import' && (
            <div className="space-y-6">
              {/* Info */}
              <div className="bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded-2xl p-4 flex gap-3">
                <AlertCircle className="text-blue-600 dark:text-blue-400 flex-shrink-0" size={20}/>
                <div>
                  <p className="font-bold text-gray-900 dark:text-white text-sm mb-1">
                    Restaurez vos {itemName} depuis une sauvegarde
                  </p>
                  <p className="text-xs text-gray-600 dark:text-gray-300">
                    Les {itemName} seront créés comme NOUVEAUX éléments. Les ID d'origine seront remplacés.
                  </p>
                </div>
              </div>

              {/* File Upload */}
              {!importResults ? (
                <>
                  <div className="border-2 border-dashed border-gray-300 dark:border-white/20 rounded-2xl p-8 text-center hover:border-dakora-green hover:bg-dakora-green/5 transition-all cursor-pointer group"
                    onClick={() => document.getElementById('import-file-input').click()}>
                    <Upload className="mx-auto mb-3 text-gray-400 group-hover:text-dakora-green transition-colors" size={32}/>
                    <p className="font-black text-gray-900 dark:text-white mb-1 text-sm">
                      {importFile ? importFile.name : 'Sélectionnez un fichier JSON'}
                    </p>
                    <p className="text-xs text-gray-500 font-bold mb-3">
                      ou glissez-déposez ici
                    </p>
                    <input
                      id="import-file-input"
                      type="file"
                      accept=".json"
                      onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                    {importFile && (
                      <div className="text-xs font-bold text-dakora-green mt-3">
                        ✓ Fichier sélectionné: {importFile.name}
                      </div>
                    )}
                  </div>

                  {/* Info import */}
                  <div className="bg-gray-50 dark:bg-white/5 rounded-2xl p-4 space-y-2 text-xs font-bold">
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-gray-400 uppercase tracking-widest">Fichier:</span>
                      <span className="text-gray-900 dark:text-white">{importFile ? '✓ Prêt' : '— Aucun fichier'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-gray-400 uppercase tracking-widest">Création:</span>
                      <span className="text-gray-900 dark:text-white">Nouveaux {itemName}</span>
                    </div>
                  </div>

                  {/* Button */}
                  <button
                    onClick={handleImport}
                    disabled={!importFile || isImporting}
                    className="w-full py-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-black uppercase tracking-widest rounded-2xl transition-all flex items-center justify-center gap-3 active:scale-95">
                    {isImporting ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"/>
                        Import en cours...
                      </>
                    ) : (
                      <>
                        <Upload size={18}/>
                        Importer les {itemName}
                      </>
                    )}
                  </button>
                </>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ExportImportModal;
