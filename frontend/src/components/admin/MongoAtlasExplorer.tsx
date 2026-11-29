import React, { useState, useEffect, useMemo } from 'react';
import {
  Database,
  Table as TableIcon,
  Code,
  List,
  Search,
  RefreshCw,
  Plus,
  Trash2,
  Edit,
  Copy,
  Check,
  ChevronRight,
  ChevronDown,
  Folder,
  FileText,
  Sparkles,
  ExternalLink,
  SlidersHorizontal,
  ChevronLeft,
  X,
  HardDrive,
  Layers,
  Terminal,
  Activity,
  CheckCircle2
} from 'lucide-react';

interface MongoCollection {
  name: string;
  type: string;
  count: number;
}

interface MongoField {
  name: string;
  type: string;
}

interface MongoAtlasExplorerProps {
  onNotify?: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const MongoAtlasExplorer: React.FC<MongoAtlasExplorerProps> = ({ onNotify }) => {
  // State
  const [collections, setCollections] = useState<MongoCollection[]>([]);
  const [selectedCollection, setSelectedCollection] = useState<string>('orders');
  const [documents, setDocuments] = useState<any[]>([]);
  const [fields, setFields] = useState<MongoField[]>([]);
  const [totalDocs, setTotalDocs] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(25);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [fetchingDocs, setFetchingDocs] = useState<boolean>(false);

  // Tabs & Views
  const [activeSubTab, setActiveSubTab] = useState<'documents' | 'aggregations' | 'schema' | 'indexes' | 'validation'>('documents');
  const [viewMode, setViewMode] = useState<'table' | 'json' | 'list'>('table');

  // Search & Query
  const [queryInput, setQueryInput] = useState<string>('');
  const [appliedQuery, setAppliedQuery] = useState<string>('');
  const [searchCluster, setSearchCluster] = useState<string>('');
  const [clusterExpanded, setClusterExpanded] = useState<boolean>(true);
  const [dbExpanded, setDbExpanded] = useState<boolean>(true);

  // Modals & Document viewer
  const [inspectDoc, setInspectDoc] = useState<any | null>(null);
  const [isEditingDoc, setIsEditingDoc] = useState<boolean>(false);
  const [docJsonString, setDocJsonString] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showCompassInfo, setShowCompassInfo] = useState<boolean>(false);

  // Fetch collections on mount
  const fetchCollections = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/mongo/collections');
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.collections) {
          setCollections(data.collections);
          // If current collection is not in list, pick orders or first
          if (!data.collections.some((c: MongoCollection) => c.name === selectedCollection)) {
            setSelectedCollection(data.collections[0]?.name || 'orders');
          }
        }
      }
    } catch (err) {
      console.error('Failed to load collections:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCollections();
  }, []);

  // Fetch documents whenever collection, page, limit, or appliedQuery changes
  const fetchDocuments = async () => {
    if (!selectedCollection) return;
    try {
      setFetchingDocs(true);
      const params = new URLSearchParams({
        collection: selectedCollection,
        page: page.toString(),
        limit: limit.toString()
      });
      if (appliedQuery) {
        params.append('query', appliedQuery);
      }

      const res = await fetch(`/api/admin/mongo/documents?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          let fetchedFields = data.fields || [];
          if (selectedCollection === 'orders') {
            if (!fetchedFields.some((f: any) => f.name === 'productName')) {
              fetchedFields.splice(6, 0, { name: 'productName', type: 'String' });
            }
            if (!fetchedFields.some((f: any) => f.name === 'quantity')) {
              fetchedFields.splice(7, 0, { name: 'quantity', type: 'Number' });
            }
          }
          setDocuments(data.documents || []);
          setFields(fetchedFields);
          setTotalDocs(data.total || 0);
          setTotalPages(data.totalPages || 1);
        }
      }
    } catch (err) {
      console.error('Failed to load documents:', err);
      onNotify?.('Error loading MongoDB documents', 'error');
    } finally {
      setFetchingDocs(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, [selectedCollection, page, limit, appliedQuery]);

  // Handle Find click
  const handleFind = () => {
    setPage(1);
    setAppliedQuery(queryInput.trim());
  };

  // Handle Reset click
  const handleReset = () => {
    setQueryInput('');
    setAppliedQuery('');
    setPage(1);
  };

  // Handle Copy to clipboard
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    onNotify?.('Copied to clipboard!', 'info');
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Handle Delete Document
  const handleDelete = async (docId: string) => {
    if (!window.confirm(`Are you sure you want to delete document "${docId}" from ${selectedCollection}?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/mongo/documents/${selectedCollection}/${docId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        onNotify?.(`Document ${docId} deleted successfully!`, 'success');
        fetchDocuments();
        fetchCollections();
      } else {
        onNotify?.('Failed to delete document', 'error');
      }
    } catch (e) {
      onNotify?.('Error deleting document', 'error');
    }
  };

  // Handle Save Document edit
  const handleSaveDoc = async () => {
    try {
      const parsed = JSON.parse(docJsonString);
      const docId = inspectDoc._id;
      const res = await fetch(`/api/admin/mongo/documents/${selectedCollection}/${docId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed)
      });
      if (res.ok) {
        onNotify?.('Document updated successfully!', 'success');
        setIsEditingDoc(false);
        setInspectDoc(null);
        fetchDocuments();
      } else {
        onNotify?.('Failed to update document', 'error');
      }
    } catch (err: any) {
      alert('Invalid JSON: ' + err.message);
    }
  };

  // Format cell value for Table View
  const renderCellContent = (value: any, fieldName: string, doc: any) => {
    if (value === undefined || value === null) {
      return <span className="text-slate-400 italic">null</span>;
    }

    if (fieldName === '_id') {
      const idStr = typeof value === 'object' && value.$oid ? value.$oid : String(value);
      return (
        <span className="font-mono text-rose-700 font-medium">
          ObjectId('{idStr}')
        </span>
      );
    }

    if (fieldName === 'productName') {
      const name = value || (doc.items && doc.items.length > 0 ? doc.items.map((i: any) => i.productName).join(', ') : 'Voraeclat Product');
      return <span className="font-medium text-emerald-900 font-sans whitespace-normal max-w-xs block">"{name}"</span>;
    }

    if (fieldName === 'quantity' || fieldName === 'qty') {
      const q = value !== undefined ? value : (doc.items ? doc.items.reduce((s: number, i: any) => s + (Number(i.quantity) || 1), 0) : 1);
      return <span className="font-mono font-bold text-amber-900 bg-amber-100/80 px-2 py-0.5 rounded border border-amber-300">{q}</span>;
    }

    if (typeof value === 'boolean') {
      return (
        <span className={`font-mono text-xs px-1.5 py-0.5 rounded ${value ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
          {String(value)}
        </span>
      );
    }

    if (typeof value === 'number') {
      return <span className="font-mono text-indigo-600 font-semibold">{value.toLocaleString()}</span>;
    }

    if (typeof value === 'string') {
      // Check if ISO Date
      if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) {
        return (
          <span className="font-mono text-sky-700 text-xs">
            {new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
          </span>
        );
      }
      return <span className="font-mono text-emerald-700">"{value}"</span>;
    }

    if (Array.isArray(value)) {
      return (
        <button
          onClick={() => {
            setInspectDoc(doc);
            setDocJsonString(JSON.stringify(doc, null, 2));
            setIsEditingDoc(false);
          }}
          className="font-mono text-xs text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 px-1.5 py-0.5 rounded border border-amber-200 transition-colors"
        >
          Array ({value.length})
        </button>
      );
    }

    if (typeof value === 'object') {
      return (
        <button
          onClick={() => {
            setInspectDoc(doc);
            setDocJsonString(JSON.stringify(doc, null, 2));
            setIsEditingDoc(false);
          }}
          className="font-mono text-xs text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-1.5 py-0.5 rounded border border-slate-300 transition-colors"
        >
          Object
        </button>
      );
    }

    return String(value);
  };

  // Filtered collections for search
  const filteredCollections = useMemo(() => {
    if (!searchCluster.trim()) return collections;
    return collections.filter(c => c.name.toLowerCase().includes(searchCluster.toLowerCase()));
  }, [collections, searchCluster]);

  return (
    <div className="bg-[#fcfdfd] text-[#1c2d38] rounded-2xl border border-slate-200 shadow-xl overflow-hidden font-sans">
      {/* ------------------------------------------------------------- */}
      {/* 1. MONGODB ATLAS HEADER BAR */}
      {/* ------------------------------------------------------------- */}
      <div className="bg-[#001e2b] text-white px-4 py-2.5 flex items-center justify-between border-b border-[#023440]">
        <div className="flex items-center gap-3 text-xs">
          {/* Official MongoDB Leaf Logo */}
          <div className="flex items-center gap-2 pr-3 border-r border-slate-700">
            <svg className="w-5 h-5 text-[#00ed64]" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C12 2 8 8 8 13.5C8 17.5 10 20 12 22C14 20 16 17.5 16 13.5C16 8 12 2 12 2ZM12 4.2C13.2 6.8 14.5 10.5 14.5 13.5C14.5 16.5 13.5 18.5 12 19.8C10.5 18.5 9.5 16.5 9.5 13.5C9.5 10.5 10.8 6.8 12 4.2Z" />
            </svg>
            <span className="font-bold tracking-tight text-sm text-white">MongoDB Atlas</span>
          </div>

          {/* Org & Project Breadcrumbs */}
          <div className="flex items-center gap-1.5 text-slate-300 font-medium">
            <span className="text-[11px] uppercase tracking-wider text-slate-400">ORGANIZATION</span>
            <span className="text-white font-semibold">kids</span>
            <span className="text-slate-500">›</span>
            <span className="text-[11px] uppercase tracking-wider text-slate-400">PROJECT</span>
            <span className="text-white font-semibold">kids shopping</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Quick Compass Guide Button */}
          <button
            onClick={() => setShowCompassInfo(!showCompassInfo)}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg border border-slate-700 transition-colors"
          >
            <Terminal className="w-3.5 h-3.5 text-[#00ed64]" />
            <span>MongoDB Compass Setup</span>
          </button>

          {/* Status Badge */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#00684a]/40 border border-[#00ed64]/30 text-[#00ed64] text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-[#00ed64] animate-pulse"></span>
            <span>Cluster: Voraeclat (Online)</span>
          </div>
        </div>
      </div>

      {/* Compass Info Banner (Collapsible) */}
      {showCompassInfo && (
        <div className="bg-gradient-to-r from-emerald-950/90 via-slate-900 to-[#001e2b] text-white p-4 border-b border-emerald-800 text-xs">
          <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 font-bold text-sm text-[#00ed64]">
                <HardDrive className="w-4 h-4" />
                <span>Connect via Desktop MongoDB Compass (Exact 1:1 Match)</span>
              </div>
              <p className="text-slate-300 mt-1 leading-relaxed">
                Want to open the official desktop MongoDB Compass app? Connect with SSH Tunnel in Compass:
                <br />
                <span className="font-mono text-emerald-300">SSH Host: 103.181.21.153 | User: saravanan | Port: 22 | URI: mongodb://localhost:27017</span>
              </p>
            </div>
            <button
              onClick={() => setShowCompassInfo(false)}
              className="text-slate-400 hover:text-white px-2 py-1 text-xs"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 2. MAIN WORKSPACE (SIDEBAR + DATA EXPLORER) */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[700px]">
        {/* LEFT SIDEBAR: CLUSTERS & COLLECTIONS TREE */}
        <div className="lg:col-span-3 bg-[#f9fbfa] border-r border-slate-200 p-3 flex flex-col">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200">
            <div className="flex items-center gap-1.5 font-bold text-slate-800 text-sm">
              <Database className="w-4 h-4 text-emerald-600" />
              <span>Data Explorer</span>
            </div>
            <button
              onClick={fetchCollections}
              title="Refresh Collections"
              className="text-slate-400 hover:text-slate-700 p-1 rounded transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Search Collections */}
          <div className="relative mb-3">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search collections..."
              value={searchCluster}
              onChange={(e) => setSearchCluster(e.target.value)}
              className="w-full pl-8 pr-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-sans"
            />
          </div>

          {/* Tree View */}
          <div className="flex-1 overflow-y-auto space-y-1">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1">
              CLUSTERS [1]
            </div>

            {/* Cluster Node: Voraeclat */}
            <div>
              <button
                onClick={() => setClusterExpanded(!clusterExpanded)}
                className="w-full flex items-center gap-1.5 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200/60 rounded transition-colors text-left"
              >
                {clusterExpanded ? <ChevronDown className="w-3.5 h-3.5 text-slate-500" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-500" />}
                <HardDrive className="w-3.5 h-3.5 text-emerald-600" />
                <span>Voraeclat</span>
              </button>

              {clusterExpanded && (
                <div className="pl-4 mt-0.5 space-y-0.5">
                  {/* Database Node: voraeclat */}
                  <div>
                    <button
                      onClick={() => setDbExpanded(!dbExpanded)}
                      className="w-full flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200/60 rounded transition-colors text-left"
                    >
                      {dbExpanded ? <ChevronDown className="w-3 h-3 text-slate-500" /> : <ChevronRight className="w-3 h-3 text-slate-500" />}
                      <Folder className="w-3.5 h-3.5 text-amber-500 fill-amber-500/20" />
                      <span>voraeclat</span>
                    </button>

                    {dbExpanded && (
                      <div className="pl-4 mt-0.5 space-y-0.5">
                        {filteredCollections.map((col) => {
                          const isActive = selectedCollection === col.name;
                          return (
                            <button
                              key={col.name}
                              onClick={() => {
                                setSelectedCollection(col.name);
                                setPage(1);
                              }}
                              className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg transition-all text-left ${
                                isActive
                                  ? 'bg-emerald-50 text-emerald-950 font-bold border-l-4 border-emerald-600 shadow-sm'
                                  : 'text-slate-600 hover:bg-slate-200/50 font-medium'
                              }`}
                            >
                              <div className="flex items-center gap-2 truncate">
                                <FileText className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-600' : 'text-slate-400'}`} />
                                <span className="truncate">{col.name}</span>
                              </div>
                              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                                isActive ? 'bg-emerald-200/70 text-emerald-900' : 'bg-slate-200/60 text-slate-500'
                              }`}>
                                {col.count}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Database Info footer in sidebar */}
          <div className="pt-2 mt-2 border-t border-slate-200 text-[11px] text-slate-500 space-y-0.5">
            <div className="flex justify-between">
              <span>Database:</span>
              <span className="font-mono font-bold text-slate-700">voraeclat</span>
            </div>
            <div className="flex justify-between">
              <span>Collections:</span>
              <span className="font-bold text-slate-700">{collections.length}</span>
            </div>
          </div>
        </div>

        {/* RIGHT AREA: DATA EXPLORER MAIN VIEW */}
        <div className="lg:col-span-9 bg-white flex flex-col">
          {/* TOP BREADCRUMBS & TOOLTIP BAR */}
          <div className="bg-[#f9fbfa] px-4 py-2 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs">
              <span className="px-2.5 py-1 bg-white border border-slate-300 rounded-md font-semibold text-slate-800 flex items-center gap-1.5 shadow-xs">
                <Folder className="w-3.5 h-3.5 text-amber-500 fill-amber-500/20" />
                <span>{selectedCollection}</span>
                <span className="text-slate-400 text-[10px]">×</span>
              </span>
              <span className="text-[11px] text-slate-500 font-mono">
                Connection: <strong className="text-slate-700">Voraeclat</strong> &bull; Database: <strong className="text-slate-700">voraeclat</strong> &bull; Collection: <strong className="text-slate-700">{selectedCollection}</strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={fetchDocuments}
                className="flex items-center gap-1.5 text-xs px-2.5 py-1 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg shadow-xs transition-colors font-medium cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 ${fetchingDocs ? 'animate-spin' : ''}`} />
                <span>Refresh Data</span>
              </button>
            </div>
          </div>

          {/* SUB-TABS: Documents, Aggregations, Schema, Indexes */}
          <div className="px-4 border-b border-slate-200 flex items-center gap-6 text-xs font-semibold bg-white">
            <button
              onClick={() => setActiveSubTab('documents')}
              className={`py-3 border-b-2 flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeSubTab === 'documents'
                  ? 'border-emerald-600 text-emerald-800'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>Documents</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-600 font-mono">
                {totalDocs}
              </span>
            </button>
            <button
              onClick={() => setActiveSubTab('aggregations')}
              className={`py-3 border-b-2 flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeSubTab === 'aggregations'
                  ? 'border-emerald-600 text-emerald-800'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>Aggregations</span>
            </button>
            <button
              onClick={() => setActiveSubTab('schema')}
              className={`py-3 border-b-2 flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeSubTab === 'schema'
                  ? 'border-emerald-600 text-emerald-800'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>Schema</span>
            </button>
            <button
              onClick={() => setActiveSubTab('indexes')}
              className={`py-3 border-b-2 flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeSubTab === 'indexes'
                  ? 'border-emerald-600 text-emerald-800'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>Indexes</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-600 font-mono">3</span>
            </button>
          </div>

          {/* QUERY & FILTER BAR */}
          <div className="p-3 bg-[#fbfdfc] border-b border-slate-200 space-y-2">
            {/* Natural Query Helper Bar */}
            <div className="relative">
              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs shadow-xs">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <input
                  type="text"
                  placeholder="Tell us what to find (e.g. status: 'Delivered', customerName: 'binu') or customer mobile number..."
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleFind()}
                  className="w-full text-xs text-slate-800 placeholder-slate-400 focus:outline-none"
                />
                <button
                  onClick={handleFind}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11px] font-semibold whitespace-nowrap transition-colors"
                >
                  Generate ✨
                </button>
              </div>
            </div>

            {/* Filter Input & Find/Reset buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex-1 min-w-[280px] flex items-center bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs focus-within:ring-1 focus-within:ring-emerald-500 shadow-xs">
                <span className="text-slate-400 mr-2 font-mono text-[11px] font-bold">Type a query:</span>
                <input
                  type="text"
                  placeholder="{ field: 'value' } or search keyword..."
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleFind()}
                  className="w-full text-xs font-mono text-slate-800 placeholder-slate-400 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleFind}
                  className="px-3.5 py-1.5 bg-[#00684a] hover:bg-[#023440] text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Find</span>
                </button>
                <button
                  onClick={handleReset}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  Reset
                </button>
                <button
                  onClick={() => {
                    const sample = selectedCollection === 'orders' ? "{ status: 'Delivered' }" : "{ }";
                    setQueryInput(sample);
                  }}
                  className="px-2.5 py-1.5 text-slate-500 hover:text-slate-700 text-xs font-medium cursor-pointer"
                >
                  Options ▾
                </button>
              </div>
            </div>
          </div>

          {/* ACTION BUTTONS & VIEW CONTROLS */}
          <div className="px-4 py-2 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Left Controls: Add Data, Bulk, Export */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setInspectDoc({ _id: `custom_${Date.now()}` });
                  setDocJsonString('{\n  "createdAt": "' + new Date().toISOString() + '"\n}');
                  setIsEditingDoc(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1 bg-[#00684a] hover:bg-[#023440] text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>ADD DATA</span>
              </button>
              <button
                onClick={() => {
                  const json = JSON.stringify(documents, null, 2);
                  handleCopy(json, 'all_docs');
                }}
                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
              >
                <Copy className="w-3 h-3" />
                <span>EXPORT CODE</span>
              </button>
            </div>

            {/* Right Controls: Pagination & View Switcher */}
            <div className="flex items-center gap-3">
              {/* Items Per Page */}
              <div className="flex items-center gap-1.5 text-slate-500">
                <span>Per Page:</span>
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
                  className="bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5 text-xs font-mono font-semibold text-slate-700 focus:outline-none"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>

              {/* Page Range Info */}
              <div className="text-slate-600 font-mono text-xs">
                {totalDocs === 0 ? '0 of 0' : `${(page - 1) * limit + 1} - ${Math.min(page * limit, totalDocs)} of ${totalDocs}`}
              </div>

              {/* Prev / Next Page Buttons */}
              <div className="flex items-center gap-1">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1 rounded hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent text-slate-600 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1 rounded hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent text-slate-600 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* View Switcher (Table [田] is the primary requested view!) */}
              <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden bg-slate-50 p-0.5">
                <button
                  onClick={() => setViewMode('list')}
                  title="List View"
                  className={`p-1 rounded transition-colors ${viewMode === 'list' ? 'bg-white shadow-xs text-slate-900 font-bold' : 'text-slate-400 hover:text-slate-700'}`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewMode('json')}
                  title="JSON View"
                  className={`p-1 rounded transition-colors ${viewMode === 'json' ? 'bg-white shadow-xs text-slate-900 font-bold' : 'text-slate-400 hover:text-slate-700'}`}
                >
                  <Code className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  title="Table View (Exact Atlas View)"
                  className={`p-1 rounded transition-colors ${viewMode === 'table' ? 'bg-[#001e2b] text-[#00ed64] font-bold shadow-xs' : 'text-slate-400 hover:text-slate-700'}`}
                >
                  <TableIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* ------------------------------------------------------------- */}
          {/* 3. TABLE VIEW (1:1 ATLAS DATA EXPLORER REPLICA) */}
          {/* ------------------------------------------------------------- */}
          <div className="flex-1 overflow-auto max-h-[620px] relative bg-white">
            {fetchingDocs ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin mb-3" />
                <p className="text-sm font-medium">Fetching documents from MongoDB...</p>
              </div>
            ) : documents.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                <FileText className="w-12 h-12 text-slate-300 mb-3" />
                <p className="text-sm font-semibold text-slate-600">No documents found in "{selectedCollection}"</p>
                <p className="text-xs text-slate-400 mt-1">Try resetting the query filter or switch collections.</p>
                <button
                  onClick={handleReset}
                  className="mt-3 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-semibold"
                >
                  Reset Filter
                </button>
              </div>
            ) : viewMode === 'table' ? (
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#f7f9f8] sticky top-0 z-10 border-b border-slate-200 select-none shadow-xs">
                  <tr>
                    {/* Index column */}
                    <th className="py-2.5 px-3 text-slate-400 font-mono text-[11px] w-10 border-r border-slate-200">
                      #
                    </th>

                    {/* Dynamic Field Headers with BSON Type Badges */}
                    {fields.map((f) => (
                      <th
                        key={f.name}
                        className="py-2 px-3 text-slate-700 font-medium border-r border-slate-200 whitespace-nowrap"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-800">{f.name}</span>
                          <span className={`text-[10px] font-mono px-1 py-0.2 rounded ${
                            f.type === 'ObjectId'
                              ? 'bg-emerald-100 text-emerald-800'
                              : f.type === 'Date'
                              ? 'bg-sky-100 text-sky-800'
                              : f.type === 'Number'
                              ? 'bg-indigo-100 text-indigo-800'
                              : f.type === 'Boolean'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-slate-200 text-slate-600'
                          }`}>
                            {f.type}
                          </span>
                        </div>
                      </th>
                    ))}

                    {/* Actions column */}
                    <th className="py-2 px-3 text-center text-slate-500 font-medium w-24 sticky right-0 bg-[#f7f9f8] border-l border-slate-200">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {documents.map((doc, idx) => {
                    const rowNumber = (page - 1) * limit + idx + 1;
                    const docIdStr = doc._id ? (typeof doc._id === 'object' && doc._id.$oid ? doc._id.$oid : String(doc._id)) : `row_${idx}`;

                    return (
                      <tr
                        key={docIdStr}
                        className="hover:bg-emerald-50/40 transition-colors group"
                      >
                        {/* Index */}
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-400 border-r border-slate-100 bg-slate-50/50">
                          {rowNumber}
                        </td>

                        {/* Fields */}
                        {fields.map((f) => (
                          <td
                            key={f.name}
                            className="py-2 px-3 border-r border-slate-100 max-w-xs truncate"
                            title={typeof doc[f.name] === 'object' ? JSON.stringify(doc[f.name]) : String(doc[f.name] || '')}
                          >
                            {renderCellContent(doc[f.name], f.name, doc)}
                          </td>
                        ))}

                        {/* Row Hover Actions (Atlas-Style Pencil, Copy, Trash) */}
                        <td className="py-1.5 px-2 text-center sticky right-0 bg-white group-hover:bg-[#f6faf8] border-l border-slate-100">
                          <div className="flex items-center justify-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => {
                                setInspectDoc(doc);
                                setDocJsonString(JSON.stringify(doc, null, 2));
                                setIsEditingDoc(true);
                              }}
                              title="Edit Document"
                              className="p-1 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded transition-colors"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleCopy(JSON.stringify(doc, null, 2), docIdStr)}
                              title="Copy Document JSON"
                              className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors"
                            >
                              {copiedId === docIdStr ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              onClick={() => handleDelete(docIdStr)}
                              title="Delete Document"
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : viewMode === 'json' ? (
              <div className="p-4 font-mono text-xs text-slate-800 space-y-4">
                {documents.map((doc, idx) => (
                  <div key={idx} className="p-3 bg-slate-50 border border-slate-200 rounded-xl relative group">
                    <button
                      onClick={() => handleCopy(JSON.stringify(doc, null, 2), `json_${idx}`)}
                      className="absolute top-3 right-3 text-xs flex items-center gap-1 px-2 py-1 bg-white border border-slate-200 rounded hover:bg-slate-100 text-slate-600"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                    <pre className="whitespace-pre-wrap">{JSON.stringify(doc, null, 2)}</pre>
                  </div>
                ))}
              </div>
            ) : (
              /* List View */
              <div className="p-4 space-y-3">
                {documents.map((doc, idx) => (
                  <div key={idx} className="p-3.5 bg-white border border-slate-200 hover:border-emerald-300 rounded-xl shadow-xs transition-all">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 text-xs">
                      <span className="font-mono text-rose-700 font-bold">
                        _id: {doc._id}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setInspectDoc(doc);
                            setDocJsonString(JSON.stringify(doc, null, 2));
                            setIsEditingDoc(true);
                          }}
                          className="px-2 py-0.5 text-xs bg-slate-100 hover:bg-slate-200 rounded text-slate-700 font-medium"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(doc._id)}
                          className="px-2 py-0.5 text-xs bg-rose-50 hover:bg-rose-100 text-rose-700 rounded font-medium"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                      {fields.slice(1, 9).map((f) => (
                        <div key={f.name}>
                          <span className="text-slate-400 text-[10px] uppercase font-bold block">{f.name}</span>
                          <span className="font-mono text-slate-800">{String(doc[f.name] || '-')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ------------------------------------------------------------- */}
          {/* 4. ATLAS FOOTER BAR */}
          {/* ------------------------------------------------------------- */}
          <div className="bg-[#f9fbfa] px-4 py-2 border-t border-slate-200 flex flex-wrap items-center justify-between text-[11px] text-slate-500">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span className="font-medium text-slate-700">Alert System Status: All Good</span>
            </div>
            <div className="flex items-center gap-3">
              <span>&copy; 2026 MongoDB, Inc.</span>
              <span>&bull;</span>
              <a href="https://www.mongodb.com/products/platform/compass" target="_blank" rel="noopener noreferrer" className="hover:text-emerald-700 underline">
                Download MongoDB Compass
              </a>
              <span>&bull;</span>
              <button onClick={() => setShowCompassInfo(true)} className="hover:text-emerald-700 underline">
                SSH Tunnel Credentials
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 5. DOCUMENT INSPECTOR / EDITOR MODAL */}
      {/* ------------------------------------------------------------- */}
      {inspectDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full overflow-hidden border border-slate-200 flex flex-col max-h-[90vh]">
            <div className="bg-[#001e2b] text-white px-5 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#00ed64]" />
                <span className="font-bold text-sm">
                  {isEditingDoc ? 'Edit Document' : 'Document Details'} - {selectedCollection}
                </span>
              </div>
              <button
                onClick={() => setInspectDoc(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-auto bg-slate-50 font-mono text-xs">
              {isEditingDoc ? (
                <textarea
                  value={docJsonString}
                  onChange={(e) => setDocJsonString(e.target.value)}
                  rows={20}
                  className="w-full h-full p-3 bg-white border border-slate-300 rounded-lg font-mono text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              ) : (
                <pre className="p-3 bg-white border border-slate-200 rounded-lg whitespace-pre-wrap text-slate-800">
                  {docJsonString}
                </pre>
              )}
            </div>

            <div className="p-3 bg-white border-t border-slate-200 flex items-center justify-between">
              <button
                onClick={() => handleCopy(docJsonString, 'modal_doc')}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy JSON</span>
              </button>

              <div className="flex items-center gap-2">
                {isEditingDoc ? (
                  <>
                    <button
                      onClick={() => setIsEditingDoc(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSaveDoc}
                      className="px-4 py-1.5 text-xs bg-[#00684a] hover:bg-[#023440] text-white font-bold rounded-lg shadow-sm"
                    >
                      Save Changes
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => setIsEditingDoc(true)}
                    className="px-4 py-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-sm"
                  >
                    Edit Document
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
