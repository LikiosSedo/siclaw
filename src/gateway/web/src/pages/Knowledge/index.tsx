import { useState, useEffect, useRef, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { BookOpen, Loader2, Search, FileText, Eye, ArrowLeft } from 'lucide-react';
import { useWebSocket } from '../../hooks/useWebSocket';
import { useKnowledge, type KnowledgeDoc } from '../../hooks/useKnowledge';

function formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function formatDate(iso?: string): string {
    if (!iso) return '-';
    return new Date(iso).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

/**
 * Preprocess LLM Wiki `[[page]]` references into markdown links with a
 * `#wiki:` scheme so ReactMarkdown's link override can intercept clicks.
 * Code fences and inline code are left untouched.
 */
function preprocessWikilinks(text: string): string {
    const segments = text.split(/(```[\s\S]*?```|`[^`]+`)/g);
    return segments.map((segment, i) => {
        if (i % 2 === 1) return segment;
        return segment.replace(/\[\[([^\]|]+?)\]\]/g, (_m, name) => {
            const slug = String(name).trim();
            return `[${slug}](#wiki:${slug})`;
        });
    }).join('');
}

export function KnowledgePage() {
    const { sendRpc, isConnected } = useWebSocket();
    const { docs, loading, loadDocs, getDoc } = useKnowledge(sendRpc);

    const [search, setSearch] = useState('');
    const [previewDoc, setPreviewDoc] = useState<KnowledgeDoc | null>(null);
    const [previewHistory, setPreviewHistory] = useState<KnowledgeDoc[]>([]);
    const [previewLoading, setPreviewLoading] = useState(false);

    const hasLoadedRef = useRef(false);
    useEffect(() => {
        if (!isConnected) { hasLoadedRef.current = false; return; }
        if (hasLoadedRef.current) return;
        hasLoadedRef.current = true;
        loadDocs();
    }, [isConnected]); // eslint-disable-line react-hooks/exhaustive-deps

    const filtered = useMemo(() => {
        if (!search.trim()) return docs;
        const q = search.toLowerCase();
        return docs.filter(d =>
            d.name.toLowerCase().includes(q) ||
            d.filePath.toLowerCase().includes(q)
        );
    }, [docs, search]);

    const openDoc = async (docId: string, pushHistory: boolean) => {
        setPreviewLoading(true);
        try {
            const full = await getDoc(docId);
            if (pushHistory && previewDoc) {
                setPreviewHistory(h => [...h, previewDoc]);
            }
            setPreviewDoc(full);
        } catch (err: any) {
            console.error('[Knowledge] Preview failed:', err);
            alert(`Could not open ${docId}: ${err?.message || 'not found'}`);
        } finally {
            setPreviewLoading(false);
        }
    };

    const handleRowPreview = (doc: KnowledgeDoc) => {
        setPreviewHistory([]);
        openDoc(doc.id, false);
    };

    const handleWikilink = (target: string) => {
        // Wiki ids are filenames. `[[roce-modes]]` means roce-modes.md.
        const fileId = target.endsWith('.md') ? target : `${target}.md`;
        openDoc(fileId, true);
    };

    const handleBack = () => {
        if (previewHistory.length === 0) return;
        const prev = previewHistory[previewHistory.length - 1];
        setPreviewHistory(h => h.slice(0, -1));
        setPreviewDoc(prev);
    };

    const handleClose = () => {
        setPreviewDoc(null);
        setPreviewHistory([]);
    };

    return (
        <div className="h-full bg-white flex flex-col">
            <header className="h-16 flex items-center px-6 bg-white sticky top-0 z-10 border-b border-gray-100">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary-50 rounded-lg">
                        <BookOpen className="w-5 h-5 text-primary-600" />
                    </div>
                    <div>
                        <h1 className="text-lg font-bold text-gray-900">Wiki</h1>
                        <p className="text-xs text-gray-500">Domain knowledge the SRE agent reads</p>
                    </div>
                </div>
            </header>

            <div className="flex-1 overflow-y-auto p-8">
                <div className="max-w-5xl mx-auto">
                    {/* Read-only banner */}
                    <div className="mb-4 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-xs text-gray-600">
                        This wiki is source-controlled. Edit pages at <code className="px-1 py-0.5 bg-white border border-gray-200 rounded font-mono">overlay/knowledge/compiled/</code> in siclaw-inner and push; runtime content updates automatically.
                    </div>

                    {/* Search */}
                    <div className="flex items-center gap-3 mb-6">
                        <div className="relative flex-1 max-w-xs">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search pages..."
                                className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                            />
                        </div>
                    </div>

                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-20">
                            <BookOpen className="w-12 h-12 text-gray-200 mx-auto mb-4" />
                            <h3 className="text-sm font-medium text-gray-900 mb-1">
                                {docs.length === 0 ? 'No wiki pages yet' : 'No matching pages'}
                            </h3>
                            <p className="text-xs text-gray-500">
                                {docs.length === 0
                                    ? 'Add pages under overlay/knowledge/compiled/ and redeploy.'
                                    : 'Try adjusting your search.'}
                            </p>
                        </div>
                    ) : (
                        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                            <table className="w-full">
                                <thead>
                                    <tr className="border-b border-gray-100 bg-gray-50/50">
                                        <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Page</th>
                                        <th className="text-right px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Size</th>
                                        <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Updated</th>
                                        <th className="text-center px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filtered.map((doc) => (
                                        <tr
                                            key={doc.id}
                                            className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 transition-colors cursor-pointer"
                                            onClick={() => handleRowPreview(doc)}
                                        >
                                            <td className="px-6 py-4">
                                                <span className="text-sm font-medium text-gray-900">{doc.name}</span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <span className="text-xs text-gray-500">{formatBytes(doc.sizeBytes)}</span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="text-xs text-gray-500">{formatDate(doc.updatedAt ?? doc.createdAt)}</span>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleRowPreview(doc); }}
                                                    className="p-1.5 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                                                    title="Preview"
                                                >
                                                    <Eye className="w-3.5 h-3.5" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* Preview Modal */}
            {previewDoc && (
                <div className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 flex items-center justify-center" onClick={handleClose}>
                    <div className="bg-white rounded-xl shadow-2xl w-[860px] max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                            <div className="flex items-center gap-3 min-w-0">
                                {previewHistory.length > 0 && (
                                    <button
                                        onClick={handleBack}
                                        className="p-1 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded transition-colors"
                                        title="Back"
                                    >
                                        <ArrowLeft className="w-4 h-4" />
                                    </button>
                                )}
                                <FileText className="w-4 h-4 text-primary-600 flex-shrink-0" />
                                <h3 className="font-semibold text-gray-900 truncate">{previewDoc.name}</h3>
                            </div>
                            <button onClick={handleClose} className="p-1 text-gray-400 hover:text-gray-600">
                                <span className="text-lg">&times;</span>
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto px-8 py-6">
                            {previewLoading ? (
                                <div className="flex items-center justify-center py-8">
                                    <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
                                </div>
                            ) : (
                                <article className="prose prose-sm max-w-none text-gray-800 leading-relaxed">
                                    <ReactMarkdown
                                        remarkPlugins={[remarkGfm]}
                                        components={{
                                            h1({ children }) { return <h1 className="text-2xl font-bold mb-3 mt-4 first:mt-0 text-gray-900">{children}</h1>; },
                                            h2({ children }) { return <h2 className="text-xl font-bold mb-2 mt-5 pb-1 border-b border-gray-100 text-gray-900">{children}</h2>; },
                                            h3({ children }) { return <h3 className="text-base font-semibold mb-2 mt-4 text-gray-900">{children}</h3>; },
                                            h4({ children }) { return <h4 className="text-sm font-semibold mb-1.5 mt-3 text-gray-900">{children}</h4>; },
                                            p({ children }) { return <p className="mb-3 last:mb-0">{children}</p>; },
                                            ul({ children }) { return <ul className="list-disc pl-6 mb-3 space-y-1">{children}</ul>; },
                                            ol({ children }) { return <ol className="list-decimal pl-6 mb-3 space-y-1">{children}</ol>; },
                                            li({ children }) { return <li className="leading-relaxed">{children}</li>; },
                                            strong({ children }) { return <strong className="font-semibold text-gray-900">{children}</strong>; },
                                            em({ children }) { return <em className="italic">{children}</em>; },
                                            hr() { return <hr className="my-5 border-gray-200" />; },
                                            pre({ children }) {
                                                return (
                                                    <pre className="bg-slate-900 text-slate-100 rounded-lg p-4 overflow-x-auto my-3 text-xs leading-relaxed">
                                                        {children}
                                                    </pre>
                                                );
                                            },
                                            code({ className, children, ...props }) {
                                                const isInline = !className;
                                                if (isInline) {
                                                    return (
                                                        <code className="bg-gray-100 text-pink-600 px-1.5 py-0.5 rounded text-[12px] font-mono" {...props}>
                                                            {children}
                                                        </code>
                                                    );
                                                }
                                                return (
                                                    <code className={`font-mono text-[12px] ${className ?? ''}`} {...props}>
                                                        {children}
                                                    </code>
                                                );
                                            },
                                            blockquote({ children }) {
                                                return (
                                                    <blockquote className="border-l-4 border-gray-200 pl-4 my-3 text-gray-600 italic">
                                                        {children}
                                                    </blockquote>
                                                );
                                            },
                                            table({ children }) {
                                                return (
                                                    <div className="overflow-x-auto my-3">
                                                        <table className="min-w-full text-sm border border-gray-200 rounded">
                                                            {children}
                                                        </table>
                                                    </div>
                                                );
                                            },
                                            th({ children }) {
                                                return <th className="border-b border-gray-200 bg-gray-50 px-3 py-2 text-left font-semibold">{children}</th>;
                                            },
                                            td({ children }) {
                                                return <td className="border-b border-gray-100 px-3 py-2 align-top">{children}</td>;
                                            },
                                            a({ href, children }) {
                                                if (href && href.startsWith('#wiki:')) {
                                                    const target = href.slice('#wiki:'.length);
                                                    return (
                                                        <button
                                                            type="button"
                                                            onClick={(e) => { e.preventDefault(); handleWikilink(target); }}
                                                            className="text-primary-600 hover:text-primary-700 hover:underline font-medium bg-transparent border-0 p-0 cursor-pointer"
                                                        >
                                                            {children}
                                                        </button>
                                                    );
                                                }
                                                return (
                                                    <a href={href} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                                                        {children}
                                                    </a>
                                                );
                                            },
                                        }}
                                    >
                                        {preprocessWikilinks(previewDoc.content || '')}
                                    </ReactMarkdown>
                                </article>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
