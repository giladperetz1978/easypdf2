import React, { useRef } from 'react';
import {
  MousePointer2,
  Type,
  X,
  Check,
  Pencil,
  PenTool,
  Download,
  ZoomIn,
  ZoomOut,
  Trash2,
  Undo2,
  Redo2,
  FilePlus,
  Image,
  Merge,
  Eraser,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Slider } from '@/components/ui/slider';
import { useLanguage } from '@/i18n/LanguageContext';
import { useIsMobile } from '@/hooks/use-mobile';
import type { Tool } from '@/types/pdf';

type ZoomMode = 'fit-width' | 'fit-page' | 'actual';

interface ToolbarProps {
  activeTool: Tool;
  onToolChange: (tool: Tool) => void;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  markSize: number;
  onMarkSizeChange: (size: number) => void;
  strokeWidth: number;
  onStrokeWidthChange: (width: number) => void;
  hasSignature: boolean;
  onUseSignature: () => void;
  onCreateSignature: () => void;
  onDeleteSignature: () => void;
  onDownloadPDF: () => void;
  onDownloadImage: () => void;
  onClearAll: () => void;
  hasAutoFilledFields?: boolean;
  onClearAutoFilledFields?: () => void;
  hasDetectedFields?: boolean;
  onFillDetectedFields?: () => void;
  onCreateManualDetectedFields?: () => void;
  onSelectUserForFields?: () => void;
  scale: number;
  zoomPercent: number;
  zoomMode: ZoomMode;
  onZoomModeChange: (mode: ZoomMode) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onNewFile?: () => void;
  onAddImage?: (dataUrl: string, width: number, height: number) => void;
  onMergeFile?: (file: File) => void;
  currentPage?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
}

const markSizes = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export function Toolbar({
  activeTool,
  onToolChange,
  fontSize,
  onFontSizeChange,
  markSize,
  onMarkSizeChange,
  strokeWidth,
  onStrokeWidthChange,
  hasSignature,
  onUseSignature,
  onCreateSignature,
  onDeleteSignature,
  onDownloadPDF,
  onDownloadImage,
  onClearAll,
  hasAutoFilledFields,
  onClearAutoFilledFields,
  hasDetectedFields,
  onFillDetectedFields,
  onCreateManualDetectedFields,
  onSelectUserForFields,
  scale,
  zoomPercent,
  zoomMode,
  onZoomModeChange,
  onZoomIn,
  onZoomOut,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onNewFile,
  onAddImage,
  onMergeFile,
  currentPage,
  totalPages,
  onPageChange,
}: ToolbarProps) {
  const { t } = useLanguage();
  const isMobile = useIsMobile();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const mergeInputRef = useRef<HTMLInputElement>(null);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onAddImage) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        // Scale down if too large
        let w = img.naturalWidth;
        let h = img.naturalHeight;
        const maxSize = 300;
        if (w > maxSize || h > maxSize) {
          const ratio = Math.min(maxSize / w, maxSize / h);
          w = w * ratio;
          h = h * ratio;
        }
        onAddImage(reader.result as string, w, h);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleMergeSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onMergeFile) return;
    onMergeFile(file);
    e.target.value = '';
  };

  const tools: { id: Tool; icon: React.ReactNode; labelKey: string }[] = [
    { id: 'select', icon: <MousePointer2 className="w-4 h-4" />, labelKey: 'toolbar.select' },
    { id: 'text', icon: <Type className="w-4 h-4" />, labelKey: 'toolbar.text' },
    { id: 'markX', icon: <X className="w-4 h-4" />, labelKey: 'toolbar.markX' },
    { id: 'markV', icon: <Check className="w-4 h-4" />, labelKey: 'toolbar.markV' },
    { id: 'draw', icon: <Pencil className="w-4 h-4" />, labelKey: 'toolbar.draw' },
    { id: 'signature', icon: <PenTool className="w-4 h-4" />, labelKey: 'toolbar.signature' },
  ];

  // Mobile layout: two rows
  if (isMobile) {
    return (
      <div data-pdf-toolbar-root className="fixed top-[50px] left-2 right-2 z-50 animate-fade-in">
        <div className="flex flex-col gap-1 px-2 py-2 bg-toolbar border border-toolbar-border rounded-lg toolbar-shadow">
          {/* Row 1: Tools + New File */}
          <div className="flex items-center justify-center gap-1 flex-wrap">
            {onNewFile && (
              <ToolButton title={t('toolbar.newFile')} onClick={onNewFile}>
                <FilePlus className="w-4 h-4" />
              </ToolButton>
            )}
            {tools.map((tool) => (
              <ToolButton
                key={tool.id}
                active={activeTool === tool.id}
                onClick={() => onToolChange(tool.id)}
                title={t(tool.labelKey)}
              >
                {tool.icon}
              </ToolButton>
            ))}
            
            {/* Tool Settings inline */}
            {activeTool === 'text' && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="ghost" size="sm" className="text-xs h-auto px-2 py-1 flex flex-col items-center leading-tight">
                    <span className="text-[10px] text-muted-foreground">{t('toolbar.fontSize')}</span>
                    <span className="font-medium">{fontSize}</span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-48" align="center">
                  <div className="space-y-2">
                    <p className="text-sm font-medium">{t('toolbar.fontSizeLabel')}</p>
                    <Slider
                      value={[fontSize]}
                      onValueChange={([v]) => onFontSizeChange(v)}
                      min={8}
                      max={48}
                      step={1}
                    />
                    <p className="text-center text-sm text-muted-foreground">{fontSize}px</p>
                  </div>
                </PopoverContent>
              </Popover>
            )}

            {(activeTool === 'markX' || activeTool === 'markV') && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="ghost" size="sm" className="text-xs h-8 px-2">
                    {markSize}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-56" align="center">
                  <div className="space-y-2">
                    <p className="text-sm font-medium">{t('toolbar.markSizeLabel')}</p>
                    <div className="grid grid-cols-5 gap-1">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((size) => (
                        <button
                          key={size}
                          onClick={() => onMarkSizeChange(size)}
                          className={cn(
                            "w-8 h-8 rounded text-sm font-medium transition-colors",
                            markSize === size
                              ? "bg-primary text-primary-foreground"
                              : "bg-secondary hover:bg-accent"
                          )}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            )}

            {activeTool === 'draw' && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="ghost" size="sm" className="text-xs h-8 px-2">
                    {strokeWidth}px
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-48" align="center">
                  <div className="space-y-2">
                    <p className="text-sm font-medium">{t('toolbar.strokeWidthLabel')}</p>
                    <Slider
                      value={[strokeWidth]}
                      onValueChange={([v]) => onStrokeWidthChange(v)}
                      min={1}
                      max={10}
                      step={1}
                    />
                    <p className="text-center text-sm text-muted-foreground">{strokeWidth}px</p>
                  </div>
                </PopoverContent>
              </Popover>
            )}

            {activeTool === 'signature' && (
              <>
                {hasSignature ? (
                  <>
                    <Button variant="ghost" size="sm" className="text-xs h-8 px-2" onClick={onUseSignature}>
                      {t('toolbar.useSignature')}
                    </Button>
                    <Button variant="ghost" size="sm" className="text-xs h-8 px-2" onClick={onCreateSignature}>
                      {t('toolbar.newSignature')}
                    </Button>
                    <Button variant="ghost" size="sm" className="text-xs h-8 px-2 text-destructive" onClick={onDeleteSignature}>
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </>
                ) : (
                  <Button variant="ghost" size="sm" className="text-xs h-8 px-2" onClick={onCreateSignature}>
                    {t('toolbar.createSignature')}
                  </Button>
                )}
              </>
            )}
          </div>

          {/* Row 2: Image, Merge, Zoom, Undo/Redo, Download, Clear */}
          <div className="flex items-center justify-center gap-1 flex-wrap">
            <ToolButton title={t('toolbar.addImage')} onClick={() => imageInputRef.current?.click()}>
              <Image className="w-4 h-4" />
            </ToolButton>
            <ToolButton title={t('toolbar.mergeFile')} onClick={() => mergeInputRef.current?.click()}>
              <Merge className="w-4 h-4" />
            </ToolButton>

            <div className="w-px h-6 bg-border mx-1" />

            <div className="flex items-center gap-1">
              <Button
                variant={zoomMode === 'fit-width' ? 'default' : 'ghost'}
                size="sm"
                className="text-[10px] h-7 px-2"
                onClick={() => onZoomModeChange('fit-width')}
              >
                {t('toolbar.fitWidth')}
              </Button>
              <Button
                variant={zoomMode === 'fit-page' ? 'default' : 'ghost'}
                size="sm"
                className="text-[10px] h-7 px-2"
                onClick={() => onZoomModeChange('fit-page')}
              >
                {t('toolbar.fitPage')}
              </Button>
              <Button
                variant={zoomMode === 'actual' ? 'default' : 'ghost'}
                size="sm"
                className="text-[10px] h-7 px-2"
                onClick={() => onZoomModeChange('actual')}
              >
                {t('toolbar.actualSize')}
              </Button>
            </div>

            <div className="w-px h-6 bg-border mx-1" />

            <ToolButton title={t('toolbar.zoomOut')} onClick={onZoomOut}>
              <ZoomOut className="w-4 h-4" />
            </ToolButton>
            <span className="text-xs text-muted-foreground min-w-[2.5rem] text-center">
              {zoomPercent}%
            </span>
            <ToolButton title={t('toolbar.zoomIn')} onClick={onZoomIn}>
              <ZoomIn className="w-4 h-4" />
            </ToolButton>

            <div className="w-px h-6 bg-border mx-1" />

            <ToolButton title={t('toolbar.undo')} onClick={onUndo} disabled={!canUndo}>
              <Undo2 className="w-4 h-4" />
            </ToolButton>
            <ToolButton title={t('toolbar.redo')} onClick={onRedo} disabled={!canRedo}>
              <Redo2 className="w-4 h-4" />
            </ToolButton>

            <div className="w-px h-6 bg-border mx-1" />

            <Popover>
              <PopoverTrigger asChild>
                <ToolButton title={t('toolbar.download')}>
                  <Download className="w-4 h-4" />
                </ToolButton>
              </PopoverTrigger>
              <PopoverContent className="w-40" align="center">
                <div className="flex flex-col gap-1">
                  <Button variant="ghost" size="sm" onClick={onDownloadPDF} className="justify-start">
                    {t('toolbar.downloadPDF')}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={onDownloadImage} className="justify-start">
                    {t('toolbar.downloadImage')}
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
            {hasDetectedFields && onFillDetectedFields && (
              <Button variant="ghost" size="sm" className="text-xs h-8 px-2" onClick={onFillDetectedFields}>
                {t('toolbar.fillFields')}
              </Button>
            )}
            {hasDetectedFields && onCreateManualDetectedFields && (
              <Button variant="ghost" size="sm" className="text-xs h-8 px-2" onClick={onCreateManualDetectedFields}>
                {t('toolbar.manualFields')}
              </Button>
            )}
            {hasDetectedFields && onSelectUserForFields && (
              <Button variant="ghost" size="sm" className="text-xs h-8 px-2" onClick={onSelectUserForFields}>
                {t('toolbar.selectUser')}
              </Button>
            )}
            {hasAutoFilledFields && onClearAutoFilledFields && (
              <ToolButton title={t('toolbar.manualEdit')} onClick={onClearAutoFilledFields}>
                <Eraser className="w-4 h-4" />
              </ToolButton>
            )}
            <ToolButton title={t('toolbar.clearAll')} onClick={onClearAll}>
              <Trash2 className="w-4 h-4" />
            </ToolButton>
          </div>

          {/* Row 3: Page navigation (mobile only) */}
          {totalPages != null && totalPages > 1 && onPageChange && currentPage != null && (
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                disabled={currentPage <= 1}
                className="px-3 py-1 rounded bg-secondary hover:bg-accent disabled:opacity-50 text-xs min-w-[50px]"
              >
                {t('toolbar.prevPage') || 'הקודם'}
              </button>
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {currentPage} / {totalPages}
              </span>
              <button
                onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage >= totalPages}
                className="px-3 py-1 rounded bg-secondary hover:bg-accent disabled:opacity-50 text-xs min-w-[50px]"
              >
                {t('toolbar.nextPage') || 'הבא'}
              </button>
            </div>
          )}
        </div>
        {/* Hidden file inputs */}
        <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageSelect} />
        <input ref={mergeInputRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={handleMergeSelect} />
      </div>
    );
  }

  // Desktop layout
  return (
    <div data-pdf-toolbar-root className="fixed top-4 left-4 right-4 z-50 animate-fade-in overflow-x-auto">
      <div className="flex items-center gap-1 px-3 py-2 bg-toolbar border border-toolbar-border rounded-lg toolbar-shadow w-max min-w-full justify-center mx-auto">
        {/* New File Button */}
        {onNewFile && (
          <div className="flex items-center gap-1 border-l border-border pl-2 ml-2">
            <ToolButton title={t('toolbar.newFile')} onClick={onNewFile}>
              <FilePlus className="w-4 h-4" />
            </ToolButton>
          </div>
        )}
        {/* Tools */}
        <div className="flex items-center gap-1 border-l border-border pl-2 ml-2">
          {tools.map((tool) => (
            <ToolButton
              key={tool.id}
              active={activeTool === tool.id}
              onClick={() => onToolChange(tool.id)}
              title={t(tool.labelKey)}
            >
              {tool.icon}
            </ToolButton>
          ))}
        </div>

        {/* Tool Settings */}
        {activeTool === 'text' && (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="sm" className="text-xs h-auto px-3 py-1 flex flex-col items-center leading-tight">
                <span className="text-[10px] text-muted-foreground">{t('toolbar.fontSize')}</span>
                <span className="font-medium">{fontSize}</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-48" align="center">
              <div className="space-y-2">
                <p className="text-sm font-medium">{t('toolbar.fontSizeLabel')}</p>
                <Slider
                  value={[fontSize]}
                  onValueChange={([v]) => onFontSizeChange(v)}
                  min={8}
                  max={48}
                  step={1}
                />
                <p className="text-center text-sm text-muted-foreground">{fontSize}px</p>
              </div>
            </PopoverContent>
          </Popover>
        )}

        {(activeTool === 'markX' || activeTool === 'markV') && (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="sm" className="text-xs h-8">
                {t('toolbar.markSize')}: {markSize}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-56" align="center">
              <div className="space-y-2">
                <p className="text-sm font-medium">{t('toolbar.markSizeLabel')}</p>
                <div className="grid grid-cols-5 gap-1">
                  {markSizes.map((size) => (
                    <button
                      key={size}
                      onClick={() => onMarkSizeChange(size)}
                      className={cn(
                        "w-8 h-8 rounded text-sm font-medium transition-colors",
                        markSize === size
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary hover:bg-accent"
                      )}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            </PopoverContent>
          </Popover>
        )}

        {activeTool === 'draw' && (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="sm" className="text-xs h-8">
                {t('toolbar.strokeWidth')}: {strokeWidth}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-48" align="center">
              <div className="space-y-2">
                <p className="text-sm font-medium">{t('toolbar.strokeWidthLabel')}</p>
                <Slider
                  value={[strokeWidth]}
                  onValueChange={([v]) => onStrokeWidthChange(v)}
                  min={1}
                  max={10}
                  step={1}
                />
                <p className="text-center text-sm text-muted-foreground">{strokeWidth}px</p>
              </div>
            </PopoverContent>
          </Popover>
        )}

        {activeTool === 'signature' && (
          <div className="flex items-center gap-1">
            {hasSignature ? (
              <>
                <Button variant="ghost" size="sm" className="text-xs h-8" onClick={onUseSignature}>
                  {t('toolbar.useSignature')}
                </Button>
                <Button variant="ghost" size="sm" className="text-xs h-8" onClick={onCreateSignature}>
                  {t('toolbar.newSignature')}
                </Button>
                <Button variant="ghost" size="sm" className="text-xs h-8 text-destructive" onClick={onDeleteSignature}>
                  {t('toolbar.deleteSignature')}
                </Button>
              </>
            ) : (
              <Button variant="ghost" size="sm" className="text-xs h-8" onClick={onCreateSignature}>
                {t('toolbar.createSignature')}
              </Button>
            )}
          </div>
        )}

        {/* Zoom Controls */}
        <div className="flex items-center gap-1 border-r border-border pr-2 mr-2">
          <Button
            variant={zoomMode === 'fit-width' ? 'default' : 'ghost'}
            size="sm"
            className="text-[11px] h-8 px-2"
            onClick={() => onZoomModeChange('fit-width')}
          >
            {t('toolbar.fitWidth')}
          </Button>
          <Button
            variant={zoomMode === 'fit-page' ? 'default' : 'ghost'}
            size="sm"
            className="text-[11px] h-8 px-2"
            onClick={() => onZoomModeChange('fit-page')}
          >
            {t('toolbar.fitPage')}
          </Button>
          <Button
            variant={zoomMode === 'actual' ? 'default' : 'ghost'}
            size="sm"
            className="text-[11px] h-8 px-2"
            onClick={() => onZoomModeChange('actual')}
          >
            {t('toolbar.actualSize')}
          </Button>

          <div className="w-px h-6 bg-border mx-1" />

          <ToolButton title={t('toolbar.zoomOut')} onClick={onZoomOut}>
            <ZoomOut className="w-4 h-4" />
          </ToolButton>
          <span className="text-xs text-muted-foreground min-w-[3rem] text-center">
            {zoomPercent}%
          </span>
          <ToolButton title={t('toolbar.zoomIn')} onClick={onZoomIn}>
            <ZoomIn className="w-4 h-4" />
          </ToolButton>
        </div>

        {/* Undo/Redo */}
        <div className="flex items-center gap-1 border-r border-border pr-2 mr-2">
          <ToolButton title={t('toolbar.undo')} onClick={onUndo} disabled={!canUndo}>
            <Undo2 className="w-4 h-4" />
          </ToolButton>
          <ToolButton title={t('toolbar.redo')} onClick={onRedo} disabled={!canRedo}>
            <Redo2 className="w-4 h-4" />
          </ToolButton>
        </div>

        {/* Image & Merge */}
        <div className="flex items-center gap-1 border-r border-border pr-2 mr-2">
          <ToolButton title={t('toolbar.addImage')} onClick={() => imageInputRef.current?.click()}>
            <Image className="w-4 h-4" />
          </ToolButton>
          <ToolButton title={t('toolbar.mergeFile')} onClick={() => mergeInputRef.current?.click()}>
            <Merge className="w-4 h-4" />
          </ToolButton>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 border-r border-border pr-2 mr-2">
          <Popover>
            <PopoverTrigger asChild>
              <ToolButton title={t('toolbar.download')}>
                <Download className="w-4 h-4" />
              </ToolButton>
            </PopoverTrigger>
            <PopoverContent className="w-40" align="center">
              <div className="flex flex-col gap-1">
                <Button variant="ghost" size="sm" onClick={onDownloadPDF} className="justify-start">
                  {t('toolbar.downloadPDF')}
                </Button>
                <Button variant="ghost" size="sm" onClick={onDownloadImage} className="justify-start">
                  {t('toolbar.downloadImage')}
                </Button>
              </div>
            </PopoverContent>
          </Popover>
          {hasDetectedFields && onFillDetectedFields && (
            <Button variant="ghost" size="sm" className="text-xs h-8 px-3" onClick={onFillDetectedFields}>
              {t('toolbar.fillFields')}
            </Button>
          )}
          {hasDetectedFields && onCreateManualDetectedFields && (
            <Button variant="ghost" size="sm" className="text-xs h-8 px-3" onClick={onCreateManualDetectedFields}>
              {t('toolbar.manualFields')}
            </Button>
          )}
          {hasDetectedFields && onSelectUserForFields && (
            <Button variant="ghost" size="sm" className="text-xs h-8 px-3" onClick={onSelectUserForFields}>
              {t('toolbar.selectUser')}
            </Button>
          )}
          {hasAutoFilledFields && onClearAutoFilledFields && (
            <ToolButton title={t('toolbar.manualEdit')} onClick={onClearAutoFilledFields}>
              <Eraser className="w-4 h-4" />
            </ToolButton>
          )}
          <ToolButton title={t('toolbar.clearAll')} onClick={onClearAll}>
            <Trash2 className="w-4 h-4" />
          </ToolButton>
        </div>
      </div>
      {/* Hidden file inputs */}
      <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageSelect} />
      <input ref={mergeInputRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={handleMergeSelect} />
    </div>
  );
}

interface ToolButtonProps {
  children: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
  title?: string;
  disabled?: boolean;
}

const ToolButton = React.forwardRef<HTMLButtonElement, ToolButtonProps>(
  ({ children, active, onClick, title, disabled }, ref) => {
    return (
      <button
        ref={ref}
        onClick={onClick}
        title={title}
        disabled={disabled}
        className={cn(
          "p-2 rounded-md transition-colors",
          active
            ? "bg-tool-active text-tool-active-foreground"
            : "hover:bg-accent text-foreground",
          disabled && "opacity-40 cursor-not-allowed"
        )}
      >
        {children}
      </button>
    );
  }
);
ToolButton.displayName = 'ToolButton';
