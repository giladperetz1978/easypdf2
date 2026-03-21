import React, { useState, useCallback, useRef, useEffect } from 'react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { FileUpload } from './FileUpload';
import { PDFViewer } from './PDFViewer';
import { Toolbar } from './Toolbar';
import { SignatureModal } from './SignatureModal';
import { SplashScreen } from './SplashScreen';
import { FileNameDialog } from './FileNameDialog';
import { UserSelectionScreen } from '@/components/user/UserSelectionScreen';
import { UserDetailsForm } from '@/components/user/UserDetailsForm';
import { LanguageSelectionScreen } from '@/components/LanguageSelectionScreen';
import { useAnnotations } from '@/hooks/useAnnotations';
import { useToolSettings } from '@/hooks/useToolSettings';
import { useSavedSignature } from '@/hooks/useSavedSignature';
import { useUsers } from '@/hooks/useUsers';
import { useLanguage } from '@/i18n/LanguageContext';
import { jsPDF } from 'jspdf';
import * as pdfjsLib from 'pdfjs-dist';
import { toast } from 'sonner';
import { downloadPDF, downloadImage } from '@/utils/fileDownload';
import type { UserProfile } from '@/types/user';
import { clearLocalErrorLogs, logLocalError, registerGlobalLocalErrorLogging } from '@/utils/localErrorLog';
import { Capacitor } from '@capacitor/core';
import { PdfOpen, base64ToFile } from '@/plugins/pdfOpen';
import { PaddleOcr } from '@/plugins/paddleOcr';

type Screen = 'splash' | 'language' | 'user-selection' | 'user-form' | 'file-upload' | 'editor';
type ZoomMode = 'fit-width' | 'fit-page' | 'actual';

interface DetectedFormField {
  pageIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  isSignature: boolean;
  value: string;
}

const MIN_SCALE = 0.25;
const MAX_SCALE = 3;
const SESSION_DRAFT_KEY = 'pdf-filler-session-draft-v1';

function clampScale(value: number) {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, value));
}

export function PDFEditor() {
  const { isLanguageSelected, t } = useLanguage();
  const [screen, setScreen] = useState<Screen>('splash');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);

  // When language is selected, move to user selection screen
  useEffect(() => {
    if (isLanguageSelected && screen === 'language') {
      setScreen('user-selection');
    }
  }, [isLanguageSelected, screen]);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  
  const [file, setFile] = useState<File | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit-width');
  const [fitScales, setFitScales] = useState({ fitWidth: 1, fitPage: 1 });
  const [userZoomFactor, setUserZoomFactor] = useState(1);
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [pendingSignaturePos, setPendingSignaturePos] = useState<{x: number, y: number} | null>(null);
  const signatureImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  
  // File name dialog state
  const [fileNameDialogOpen, setFileNameDialogOpen] = useState(false);
  const [pendingDownloadType, setPendingDownloadType] = useState<'pdf' | 'image' | null>(null);
  const pendingBlobRef = useRef<Blob | null>(null);
  const [pendingDraft, setPendingDraft] = useState<{ file: File; annotations: any[]; page: number } | null>(null);
  const [showDraftRestoreDialog, setShowDraftRestoreDialog] = useState(false);
  const [showClearLocalDataConfirm, setShowClearLocalDataConfirm] = useState(false);
  const [externalPendingFile, setExternalPendingFile] = useState<File | null>(null);
  const [toolbarOffset, setToolbarOffset] = useState(96);
  const [autoFilledAnnotationIds, setAutoFilledAnnotationIds] = useState<string[]>([]);
  const [showClearAutoFilledConfirm, setShowClearAutoFilledConfirm] = useState(false);
  const [detectedFields, setDetectedFields] = useState<DetectedFormField[]>([]);
  const [showDetectedFieldsConfirm, setShowDetectedFieldsConfirm] = useState(false);
  const [showNoFieldsDialog, setShowNoFieldsDialog] = useState(false);

  const { users, addUser, updateUser, deleteUser, canAddMore } = useUsers();
  const { annotations, selectedId, setSelectedId, addAnnotation, updateAnnotation, removeAnnotation, clearAll, replaceAll, undo, redo, canUndo, canRedo } = useAnnotations();
  const { activeTool, setActiveTool, settings, updateSetting } = useToolSettings();
  const { savedSignature, saveSignature, deleteSignature, hasSignature } = useSavedSignature();
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);

  const computeFitScales = useCallback((pageWidth: number, pageHeight: number) => {
    const viewportWidth = Math.max(320, window.innerWidth - 48);
    const viewportHeight = Math.max(240, window.innerHeight * 0.7);

    const fitWidth = clampScale((viewportWidth / pageWidth) * 0.98);
    const fitPage = clampScale(Math.min(viewportWidth / pageWidth, viewportHeight / pageHeight) * 0.98);

    return { fitWidth, fitPage };
  }, []);

  const getBaseScaleForMode = useCallback((mode: ZoomMode) => {
    if (mode === 'fit-page') return fitScales.fitPage;
    if (mode === 'fit-width') return fitScales.fitWidth;
    return 1;
  }, [fitScales]);

  const scale = clampScale(getBaseScaleForMode(zoomMode) * userZoomFactor);

  const getTodayFillDate = useCallback(() => {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = String(now.getFullYear());
    return `${dd}/${mm}/${yyyy}`;
  }, []);

  const isExplicitDateField = useCallback((fieldName: string) => {
    const normalized = fieldName
      .toLowerCase()
      .replace(/[.:/\\_\-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // Date is auto-filled only for an exact standalone date label.
    return normalized === 'date' || normalized === 'תאריך';
  }, []);

  const getMappedUserValue = useCallback((fieldName: string, user: UserProfile) => {
    const key = fieldName.toLowerCase();
    const compactKey = key
      .replace(/["'`״׳]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (isExplicitDateField(fieldName)) return getTodayFillDate();

    if (key.includes('first') || key.includes('given') || key.includes('שם פרטי') || key === 'פרטי') return user.firstName;
    if (key.includes('last') || key.includes('family') || key.includes('surname') || key.includes('שם משפחה') || key === 'משפחה') return user.lastName;
    if (compactKey.includes('אני החתום מטה') || compactKey.includes('החתום מטה') || compactKey.includes('אני החמ') || compactKey.includes('החמ') || key.includes('full') || key.includes('שם מלא') || key === 'name' || (key.includes('שם') && !key.includes('פרטי') && !key.includes('משפחה') && !key.includes('בוחן') && !key.includes('רישיון'))) return `${user.firstName} ${user.lastName}`.trim();
    if (key.includes('id') || key.includes('identity') || key.includes('תז') || key.includes('ת.ז') || key.includes('תעודת') || key.includes('זהות') || key.includes("מס' ת") || key.includes('מספר ת')) return user.idNumber;
    if (key.includes('phone') || key.includes('mobile') || key.includes('tel') || key.includes('טלפון') || key.includes('נייד')) return user.phone;
    if (key.includes('mail') || key.includes('email') || key.includes('אימייל') || key.includes('מייל') || key.includes('דוא"ל')) return user.email;
    if (key.includes('address') || key.includes('street') || key.includes('כתובת') && !key.includes('מייל')) return user.address;
    if (key.includes('city') || key.includes('town') || key.includes('יישוב') || key.includes('עיר')) return user.city;

    if (user.customFields && user.customFields.length > 0) {
      const custom = user.customFields.find((f) => f.label && key.includes(f.label.toLowerCase()));
      if (custom?.value) return custom.value;
    }

    return '';
  }, [getTodayFillDate, isExplicitDateField]);

  // Detects fill-in areas in flat PDFs (no AcroForm widgets) via text layer analysis.
  // Three strategies:
  //  A – items containing _____ sequences (explicit blanks) – works for any language/PDF
  //  B – standalone colon-ending label lines (label on right, blank to the left) – RTL & LTR
  //  C – multiple label-only items on one row (column-header tables, fill area below) – any script
  const detectFlatPdfFormFields = useCallback(async (
    pdfDoc: pdfjsLib.PDFDocumentProxy,
    user?: UserProfile | null,
  ): Promise<DetectedFormField[]> => {
    const fields: DetectedFormField[] = [];
    const seen = new Set<string>();
    const semanticSeen = new Set<string>();

    interface TItem { str: string; x: number; y: number; width: number; height: number; }
    interface TLine { y: number; items: TItem[]; }
    interface DrawnCell { x: number; y: number; w: number; h: number; }
    interface CellInfo { cell: DrawnCell; text: string; isLabel: boolean; isEmpty: boolean; }

    const renderPageAsBase64 = async (page: pdfjsLib.PDFPageProxy, scale = 1.4) => {
      if (typeof document === 'undefined') return null;
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      return canvas.toDataURL('image/png').replace(/^data:image\/png;base64,/, '');
    };

    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum += 1) {
      const page = await pdfDoc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1 });
      const vh = viewport.height;
      const textContent = await page.getTextContent();

      // Group items by Y baseline (±5 units)
      const lines: TLine[] = [];
      for (const raw of textContent.items as any[]) {
        if (!raw?.str?.trim()) continue;
        const str = String(raw.str);
        const x = Number(raw.transform[4]);
        const y = Number(raw.transform[5]);
        const w = Number(raw.width) || 0;
        const h = Number(raw.height) || 12;
        let placed = false;
        for (const line of lines) {
          if (Math.abs(line.y - y) < 5) { line.items.push({ str, x, y, width: w, height: h }); placed = true; break; }
        }
        if (!placed) lines.push({ y, items: [{ str, x, y, width: w, height: h }] });
      }
      for (const line of lines) line.items.sort((a, b) => a.x - b.x);

      const pushField = (
        fillX: number,
        fillY: number,
        fillW: number,
        fillH: number,
        label: string,
        placement: 'line' | 'cell' = 'line',
      ) => {
        const cleanLabel = label.replace(/[_:\s]+$/g, '').replace(/^[_:\s]+/g, '').trim();
        if (!cleanLabel || fillW < 20 || fillH < 8) return;

        const normalizedLabel = cleanLabel
          .toLowerCase()
          .replace(/["'`״׳]/g, '')
          .replace(/[^\p{L}\p{N}\s]/gu, ' ')
          .replace(/\s+/g, ' ')
          .trim();

        const hasStrongOverlap = (x: number, y: number, w: number, h: number) => {
          const right = x + w;
          const bottom = y + h;
          for (const existing of fields) {
            if (existing.pageIndex !== pageNum) continue;
            const exRight = existing.x + existing.width;
            const exBottom = existing.y + existing.height;
            const ix = Math.max(0, Math.min(right, exRight) - Math.max(x, existing.x));
            const iy = Math.max(0, Math.min(bottom, exBottom) - Math.max(y, existing.y));
            const intersection = ix * iy;
            if (intersection <= 0) continue;
            const minArea = Math.max(1, Math.min(w * h, existing.width * existing.height));
            if (intersection / minArea >= 0.55) return true;

            const centerDx = Math.abs((x + w / 2) - (existing.x + existing.width / 2));
            const centerDy = Math.abs((y + h / 2) - (existing.y + existing.height / 2));
            if (centerDx <= 18 && centerDy <= 10) return true;
          }
          return false;
        };

        // User-calibrated visual alignment for these flat PDFs.
        const adjustedX = Math.max(0, fillX + (placement === 'cell' ? 8 : 15));
        const adjustedY = Math.max(0, placement === 'cell' ? fillY + 6 : fillY - 25);
        const adjustedW = Math.max(24, placement === 'cell' ? fillW - 6 : fillW);
        const adjustedH = Math.max(12, placement === 'cell' ? fillH + 2 : fillH);
        // Keep legacy non-table behavior intact; overlap suppression is only for cell/table mode.
        if (placement === 'cell' && hasStrongOverlap(adjustedX, adjustedY, adjustedW, adjustedH)) return;

        const semanticLabel =
          normalizedLabel.includes('חתימ') || normalizedLabel.includes('sign')
            ? 'signature'
            : (isExplicitDateField(cleanLabel) || normalizedLabel.includes('תאריך') || normalizedLabel.includes('date'))
              ? 'date'
              : (normalizedLabel.includes('חתום מטה') || normalizedLabel.includes('החמ'))
                ? 'undersigned-name'
                : normalizedLabel;
        const semanticKey = semanticLabel === 'signature'
          ? `sem:${pageNum}:signature:row${Math.round(adjustedY / 22)}`
          : `sem:${pageNum}:${semanticLabel}:${Math.round(adjustedX / 28)}:${Math.round(adjustedY / 18)}`;
        if (semanticSeen.has(semanticKey)) return;

        const key = `flat:${pageNum}:${Math.round(adjustedX)}:${Math.round(adjustedY)}:${Math.round(adjustedW)}:${Math.round(adjustedH)}`;
        if (seen.has(key)) return;
        seen.add(key);
        semanticSeen.add(semanticKey);
        const isSignature = cleanLabel.includes('חתימ') || cleanLabel.toLowerCase().includes('sign');
        const value = user ? getMappedUserValue(cleanLabel, user) : '';
        fields.push({ pageIndex: pageNum, x: adjustedX, y: adjustedY, width: adjustedW, height: adjustedH, isSignature, value });
      };

      const isLikelyLabelToken = (value: string) => {
        const s = value.trim();
        return s.length >= 2
          && s.length <= 36
          && /[\p{L}]/u.test(s)
          && !s.match(/[!?;،。]$/)
          && !/^[\d\s\-–—/\\|]+$/.test(s);
      };

      const isLikelyFieldLabelToken = (value: string) => {
        const s = value.trim();
        const words = s.split(/\s+/).filter(Boolean).length;
        return isLikelyLabelToken(s)
          && s.length <= 22
          && words <= 3
          && !/[.,]/.test(s)
          && !/^(אני|לא|על|ידי|של|עם|כי)\b/.test(s);
      };

      // Operator-based table detection (vector lines/rectangles), inspired by lattice extractors.
      // This runs once per page and then suppresses the weaker header-only Strategy C.
      const allPageItems = lines.flatMap(l => l.items);
      let vectorTableDetected = false;
      try {
        const opList = await page.getOperatorList();
        const { fnArray, argsArray } = opList;
        const rawCells: DrawnCell[] = [];
        const hSegs: { x1: number; x2: number; y: number }[] = [];
        const vSegs: { y1: number; y2: number; x: number }[] = [];

        let cx = 0;
        let cy = 0;
        for (let i = 0; i < fnArray.length; i++) {
          const op = fnArray[i];
          const args = argsArray[i] as number[];
          if (op === pdfjsLib.OPS.rectangle) {
            const [rx, ry, rw, rh] = args;
            const aw = Math.abs(rw);
            const ah = Math.abs(rh);
            if (aw >= 20 && ah >= 10 && aw < viewport.width * 0.9 && ah < vh * 0.4) {
              const x = rw >= 0 ? rx : rx + rw;
              const topPdf = rh >= 0 ? ry + rh : ry;
              rawCells.push({ x, y: Math.max(0, vh - topPdf), w: aw, h: ah });
            }
          } else if (op === pdfjsLib.OPS.moveTo) {
            cx = args[0];
            cy = args[1];
          } else if (op === pdfjsLib.OPS.lineTo) {
            const nx = args[0];
            const ny = args[1];
            const dx = Math.abs(nx - cx);
            const dy = Math.abs(ny - cy);
            if (dy < 2 && dx > 16) hSegs.push({ x1: Math.min(cx, nx), x2: Math.max(cx, nx), y: (cy + ny) / 2 });
            if (dx < 2 && dy > 12) vSegs.push({ y1: Math.min(cy, ny), y2: Math.max(cy, ny), x: (cx + nx) / 2 });
            cx = nx;
            cy = ny;
          }
        }

        const clusterValues = (vals: number[], tol: number) => {
          const sorted = [...vals].sort((a, b) => a - b);
          const clusters: number[] = [];
          let group: number[] = [];
          for (const v of sorted) {
            if (!group.length || Math.abs(v - group[group.length - 1]) <= tol) {
              group.push(v);
            } else {
              clusters.push(group.reduce((a, b) => a + b, 0) / group.length);
              group = [v];
            }
          }
          if (group.length) clusters.push(group.reduce((a, b) => a + b, 0) / group.length);
          return clusters;
        };

        if (rawCells.length < 2 && hSegs.length >= 2 && vSegs.length >= 2) {
          const xs = clusterValues(vSegs.map(s => s.x), 3);
          const ys = clusterValues(hSegs.map(s => s.y), 3);
          for (let yi = 0; yi < ys.length - 1; yi++) {
            for (let xi = 0; xi < xs.length - 1; xi++) {
              const w = xs[xi + 1] - xs[xi];
              const h = ys[yi + 1] - ys[yi];
              if (w >= 20 && h >= 10) {
                rawCells.push({ x: xs[xi], y: Math.max(0, vh - ys[yi + 1]), w, h });
              }
            }
          }
        }

        if (rawCells.length >= 2) {
          vectorTableDetected = true;

          const isInCell = (it: TItem, c: DrawnCell) => {
            const mx = it.x + it.width / 2;
            const my = vh - it.y - it.height / 2;
            return mx >= c.x - 4 && mx <= c.x + c.w + 4 && my >= c.y - 4 && my <= c.y + c.h + 4;
          };

          const cellInfos: CellInfo[] = rawCells.map((cell) => {
            const inside = allPageItems.filter(it => isInCell(it, cell));
            const text = inside.map(i => i.str).join(' ').replace(/\s+/g, ' ').trim();
            const isEmpty = text.length < 2;
            return {
              cell,
              text,
              isLabel: !isEmpty && isLikelyFieldLabelToken(text),
              isEmpty,
            };
          });

          for (const info of cellInfos) {
            if (!info.isLabel) continue;
            const label = info.text;
            const source = info.cell;
            const rtl = /[\u0590-\u08FF]/.test(label);

            const rowEmpty = cellInfos.filter(c => c.isEmpty).filter(c => {
              const overlapY = Math.min(source.y + source.h, c.cell.y + c.cell.h) - Math.max(source.y, c.cell.y);
              return overlapY >= Math.min(source.h, c.cell.h) * 0.4;
            });

            const left = rowEmpty
              .filter(c => c.cell.x + c.cell.w <= source.x + 6)
              .sort((a, b) => (b.cell.x + b.cell.w) - (a.cell.x + a.cell.w))[0];
            const right = rowEmpty
              .filter(c => c.cell.x >= source.x + source.w - 6)
              .sort((a, b) => a.cell.x - b.cell.x)[0];
            const below = cellInfos
              .filter(c => c.isEmpty)
              .filter(c => {
                const yGap = c.cell.y - (source.y + source.h);
                const overlapX = Math.min(source.x + source.w, c.cell.x + c.cell.w) - Math.max(source.x, c.cell.x);
                return yGap >= -6 && yGap <= 34 && overlapX >= Math.min(source.w, c.cell.w) * 0.4;
              })
              .sort((a, b) => a.cell.y - b.cell.y)[0];

            const target = rtl ? (left ?? below ?? right) : (right ?? below ?? left);
            if (target) {
              const pad = 3;
              pushField(
                target.cell.x + pad,
                target.cell.y + pad,
                Math.max(24, target.cell.w - pad * 2),
                Math.max(12, target.cell.h - pad * 2),
                label,
                'cell',
              );
            }
          }
        }
      } catch {
        // Ignore operator parsing failures and continue with text-based strategies.
      }

      // Native PaddleOCR path (Phase 1): attempt plugin first on Android for table pages.
      // If plugin is unavailable or returns no fields, continue with existing strategies.
      if (!vectorTableDetected && Capacitor.getPlatform() === 'android') {
        try {
          const status = await PaddleOcr.isReady();
          if (status.available) {
            const imageBase64 = await renderPageAsBase64(page);
            if (imageBase64) {
              const paddleResult = await PaddleOcr.detectTableFields({ imageBase64, pageIndex: pageNum });
              console.log('[PaddleOcr]', {
                page: pageNum,
                available: paddleResult.available,
                tookMs: paddleResult.tookMs,
                reason: paddleResult.reason,
                fields: paddleResult.fields?.length || 0,
              });
              if (paddleResult.available && paddleResult.fields?.length) {
                for (const f of paddleResult.fields) {
                  pushField(f.x, f.y, f.width, f.height, f.label, 'cell');
                }
                vectorTableDetected = true;
              }
            }
          }
        } catch {
          // Keep silent and continue with current text/vector fallback.
        }
      }

      for (const line of lines) {
        const items = line.items;
        if (!items.length) continue;

        const hasTextInArea = (x: number, yTop: number, w: number, h: number) => {
          const right = x + w;
          const bottom = yTop + h;
          for (const scanLine of lines) {
            for (const token of scanLine.items) {
              const tokenX = token.x;
              const tokenRight = token.x + token.width;
              const tokenTop = vh - token.y;
              const tokenBottom = tokenTop + Math.max(10, token.height);
              const intersects = tokenRight > x && tokenX < right && tokenBottom > yTop && tokenTop < bottom;
              if (intersects) return true;
            }
          }
          return false;
        };

        // ── Strategy A: underscore sequences ──────────────────────────────────
        let hasUnderscores = false;
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (!item.str.match(/_{3,}/)) continue;
          hasUnderscores = true;

          // Mixed item like "___________:תאריך" or "Name: _______" – label baked into same text item
          const mixed = item.str.replace(/_{3,}/g, '').replace(/[:|\\s]+/g, '').trim();
          if (mixed.length >= 2 && /\w/.test(mixed)) {
            // Use full item width for the blank, label extracted from the non-underscore part
            pushField(item.x, vh - item.y, Math.max(item.width, 60), Math.max(item.height, 14), mixed);
            continue;
          }

          // Pure underscore item – merge consecutive blank items, then find adjacent label
          let blankX = item.x;
          let blankEnd = item.x + item.width;
          let blankH = item.height;
          let k = i + 1;
          while (k < items.length && items[k].str.match(/^[_\s]+$/) && items[k].x <= blankEnd + 15) {
            blankEnd = Math.max(blankEnd, items[k].x + items[k].width);
            blankH = Math.max(blankH, items[k].height);
            k++;
          }

          // Label = nearest non-underscore neighbour (right neighbour preferred for RTL)
          let label = '';
          if (k < items.length && !items[k].str.match(/_{3,}/)) {
            label = items[k].str;
          } else if (i > 0 && !items[i - 1].str.match(/_{3,}/)) {
            label = items[i - 1].str;
          }
          pushField(blankX, vh - item.y, Math.max(blankEnd - blankX, 60), Math.max(blankH, 14), label);
        }

        // ── Strategy B: colon-ending label items, any language ───────────────
        // Works for both RTL (Hebrew/Arabic) and LTR (English/Russian/etc.) forms.
        // For RTL: label is on the right → fill area is to the left of the label.
        // For LTR: label is on the left  → fill area is to the right of the label.
        if (!hasUnderscores) {
          for (const item of items) {
            const str = item.str.trim();
            // Accept colon at end (with optional RTL mark or space)
            if (!/[:\uFE13\u200f]\s*$/.test(str) && !str.endsWith(':')) continue;
            const label = str.replace(/[:\uFE13\u200f\s]+$/, '').trim();
            // Must look like a real label: at least 2 chars containing a letter
            if (label.length < 2 || !/[\p{L}]/u.test(label)) continue;
            const isSignatureLabel = label.includes('חתימ') || label.toLowerCase().includes('sign');
            const preferredW = isSignatureLabel ? 150 : 180;
            const isRtlLabel = /[\u0590-\u08FF]/.test(label);

            // RTL: label on right side, blank sits just to its left (not to the page edge)
            const pageW = viewport.width;
            if (isRtlLabel || item.x > pageW * 0.5) {
              const availableLeft = item.x - 55;
              const fillW = Math.min(preferredW, Math.max(40, availableLeft));
              const fillX = Math.max(55, item.x - fillW - 8);
              if (fillW >= 40) pushField(fillX, vh - item.y, fillW, Math.max(item.height, 14), label);
            } else {
              // LTR: label on left side, blank sits just to its right
              const labelRight = item.x + item.width;
              const availableRight = pageW - labelRight - 55;
              const fillW = Math.min(preferredW, Math.max(40, availableRight));
              const fillX = labelRight + 8;
              if (fillW >= 40) pushField(fillX, vh - item.y, fillW, Math.max(item.height, 14), label);
            }
          }
        }

        // ── Strategy D: large gaps between neighbouring text items ───────────
        // Captures visual blanks where the PDF has no underscores but leaves horizontal empty space.
        if (!hasUnderscores && items.length >= 2) {
          const likelyHeaderRow = items.length >= 3 && items.every(it => {
            const s = it.str.trim();
            return isLikelyLabelToken(s) && !s.match(/_{3,}/);
          });
          if (!likelyHeaderRow) {
            for (let i = 0; i < items.length - 1; i++) {
              const left = items[i];
              const right = items[i + 1];
              const gapStart = left.x + left.width;
              const gapEnd = right.x;
              const gapW = gapEnd - gapStart;
              if (gapW < 38 || gapW > 260) continue;

              const leftLabel = isLikelyFieldLabelToken(left.str);
              const rightLabel = isLikelyFieldLabelToken(right.str);
              if (!leftLabel && !rightLabel) continue;

              const rtlContext = /[\u0590-\u08FF]/.test(left.str) || /[\u0590-\u08FF]/.test(right.str);
              const chosenLabel = rtlContext ? (rightLabel ? right.str : left.str) : (leftLabel ? left.str : right.str);
              const fillH = Math.max(14, Math.max(left.height, right.height));
              pushField(gapStart + 2, vh - left.y, gapW - 4, fillH, chosenLabel);
            }

            // Disabled broad phrase-gap detection to prevent false positives in paragraph text.
          }
        }

        // ── Strategy E: explicit signature/date anchors (works even with table lines) ──
        if (!hasUnderscores) {
          for (const item of items) {
            const raw = item.str.trim();
            if (!raw) continue;
            const normalized = raw
              .toLowerCase()
              .replace(/["'`״׳]/g, '')
              .replace(/\s+/g, ' ')
              .trim();

            const isSignatureAnchor = normalized.includes('חתימ') || normalized.includes('signature') || normalized.includes('sign');
            const isDateAnchor = normalized.includes('תאריך') || normalized.includes('date');
            if (!isSignatureAnchor && !isDateAnchor) continue;

            const preferredW = isSignatureAnchor ? 170 : 130;
            const isRtl = /[\u0590-\u08FF]/.test(raw);
            const pageW = viewport.width;

            if (isRtl || item.x > pageW * 0.5) {
              const fillW = Math.min(preferredW, Math.max(48, item.x - 55));
              const fillX = Math.max(55, item.x - fillW - 10);
              pushField(fillX, vh - item.y, fillW, Math.max(14, item.height), raw, 'line');
            } else {
              const labelRight = item.x + item.width;
              const fillW = Math.min(preferredW, Math.max(48, pageW - labelRight - 55));
              const fillX = labelRight + 10;
              pushField(fillX, vh - item.y, fillW, Math.max(14, item.height), raw, 'line');
            }
          }
        }

        // ── Strategy C: column-header rows (3+ label items, any script/language) ──
        // Detects table-style forms where a row of labels sits above blank cells.
        // Guard: only short labels (≤ 20 chars) that look like field names, not body text.
        if (!hasUnderscores && !vectorTableDetected && items.length >= 3) {
          const allLabels = items.every(it => {
            const s = it.str.trim();
            return isLikelyLabelToken(s)
              && !s.match(/_{3,}/); // not an underscore blank
          });
          if (allLabels) {
            for (let i = 0; i < items.length; i++) {
              const item = items[i];
              const label = item.str.replace(/[_:]+/g, '').trim();
              if (label.length < 2) continue;

              const prev = i > 0 ? items[i - 1] : null;
              const next = i < items.length - 1 ? items[i + 1] : null;
              const leftBound = prev
                ? (prev.x + prev.width + item.x) / 2
                : Math.max(0, item.x - Math.max(12, item.width * 0.35));
              const rightBound = next
                ? (item.x + item.width + next.x) / 2
                : Math.min(viewport.width, item.x + item.width + Math.max(12, item.width * 0.35));

              const labelTop = vh - item.y;
              const labelH = Math.max(12, item.height);
              const columnX = Math.max(0, leftBound + 1);
              const columnW = Math.max(24, rightBound - leftBound - 2);
              const columnRight = columnX + columnW;
              const labelLeftInCell = Math.max(columnX, item.x);
              const labelRightInCell = Math.min(columnRight, item.x + item.width);

              const isRtlLabel = /[\u0590-\u08FF]/.test(label);
              const sidePad = 3;
              let sideX = columnX;
              let sideW = 0;
              if (isRtlLabel) {
                sideX = columnX;
                sideW = Math.max(0, (labelLeftInCell - sidePad) - columnX);
              } else {
                sideX = Math.min(columnRight, labelRightInCell + sidePad);
                sideW = Math.max(0, columnRight - sideX);
              }
              const sideY = labelTop - 1;
              const sideH = Math.max(14, labelH + 4);

              const belowX = columnX;
              const belowY = labelTop + labelH + 3;
              const belowW = columnW;
              const belowH = Math.max(16, labelH * 1.3);

              const aboveX = columnX;
              const aboveY = Math.max(0, labelTop - Math.max(17, labelH * 1.45));
              const aboveW = columnW;
              const aboveH = Math.max(14, labelH * 1.1);

              // Table logic requested: prefer side, else below, else above, and only in empty areas.
              if (sideW >= 24 && !hasTextInArea(sideX, sideY, sideW, sideH)) {
                pushField(sideX, sideY, sideW, sideH, label, 'cell');
              } else if (!hasTextInArea(belowX, belowY, belowW, belowH)) {
                pushField(belowX, belowY, belowW, belowH, label, 'cell');
              } else if (!hasTextInArea(aboveX, aboveY, aboveW, aboveH)) {
                pushField(aboveX, aboveY, aboveW, aboveH, label, 'cell');
              } else {
                // If every candidate zone has some text noise, still keep a field in its natural cell.
                pushField(belowX, belowY, belowW, belowH, label, 'cell');
              }
            }
          }
        }
      }
    }
    return fields;
  }, [getMappedUserValue, isExplicitDateField]);

  const detectPdfFormFields = useCallback(async (pdfDoc: pdfjsLib.PDFDocumentProxy, user?: UserProfile | null) => {
    const fields: DetectedFormField[] = [];
    const seen = new Set<string>();
    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum += 1) {
      const page = await pdfDoc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1 });
      const [displayAnnotations, printAnnotations] = await Promise.all([
        page.getAnnotations({ intent: 'display' }),
        page.getAnnotations({ intent: 'print' }),
      ]);
      const annotationsOnPage = [...displayAnnotations, ...printAnnotations];

      for (const rawAnn of annotationsOnPage as any[]) {
        const subtype = String(rawAnn?.subtype || '').toLowerCase();
        const annotationType = Number(rawAnn?.annotationType);
        const hasFormHints = Boolean(rawAnn?.fieldType || rawAnn?.fieldName || rawAnn?.alternativeText);
        const isWidget = subtype === 'widget' || annotationType === 20 || hasFormHints;
        if (!isWidget) continue;

        const rect = rawAnn.rect as number[] | undefined;
        if (!rect || rect.length < 4) continue;

        const minX = Math.min(rect[0], rect[2]);
        const maxY = Math.max(rect[1], rect[3]);
        const width = Math.max(20, Math.abs(rect[2] - rect[0]));
        const height = Math.max(20, Math.abs(rect[3] - rect[1]));
        const yTop = viewport.height - maxY;

        const fieldType = String(rawAnn.fieldType || '').toLowerCase();
        const fieldName = String(rawAnn.fieldName || rawAnn.alternativeText || rawAnn.fieldValue || '').trim();
        const normalizedFieldName = fieldName.toLowerCase();

        const isSignatureField =
          fieldType === 'sig' ||
          normalizedFieldName.includes('sign') ||
          normalizedFieldName.includes('חתימ') ||
          normalizedFieldName.includes('signature');

        const value = isSignatureField || !user ? '' : getMappedUserValue(normalizedFieldName, user);
        const key = `${pageNum}:${Math.round(minX)}:${Math.round(yTop)}:${Math.round(width)}:${Math.round(height)}:${normalizedFieldName}`;
        if (seen.has(key)) continue;
        seen.add(key);

        fields.push({
          pageIndex: pageNum,
          x: minX,
          y: yTop,
          width,
          height,
          isSignature: isSignatureField,
          value,
        });
      }
    }

    // If no AcroForm widgets found, fall back to text-layer flat-form detection
    if (fields.length === 0) {
      const flatFields = await detectFlatPdfFormFields(pdfDoc, user);
      fields.push(...flatFields);
    }

    return fields;
  }, [getMappedUserValue, detectFlatPdfFormFields]);

  const applyAutoFillFromDetectedFields = useCallback((fields: DetectedFormField[], user: UserProfile) => {
    const generatedIds: string[] = [];
    const globalYOffset = 0;

    const estimateTextWidth = (value: string, fontSize: number, minWidth: number) => {
      const approxCharWidth = fontSize * 0.62;
      return Math.max(minWidth, Math.ceil(value.length * approxCharWidth) + 12);
    };

    const getContentDirection = (value: string): 'rtl' | 'ltr' => {
      if (/[\u0590-\u08FF]/.test(value)) return 'rtl';
      return 'ltr';
    };

    const getHorizontalNudge = (value: string) => {
      const trimmed = value.trim();
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) return 0;
      if (/^[\d\s()+\-./]+$/.test(trimmed)) return 8;
      if (/[A-Za-z]/.test(trimmed) && !/[\u0590-\u08FF]/.test(trimmed)) return 2;
      if (/[\u0590-\u08FF]/.test(trimmed)) return -50;
      return 0;
    };

    fields.forEach((field) => {
      if (field.isSignature) {
        if (!user.signature) return;
        const id = crypto.randomUUID();
        addAnnotation({
          id,
          type: 'signature',
          x: field.x,
          y: field.y + globalYOffset,
          dataUrl: user.signature,
          width: Math.max(120, field.width),
          height: Math.max(45, field.height),
          pageIndex: field.pageIndex,
        });
        generatedIds.push(id);
        return;
      }

      if (!field.value) return;
      const id = crypto.randomUUID();
      const fontSize = Math.min(settings.fontSize, Math.max(10, Math.floor(field.height * 0.7)));
      const contentIsDate = /^\d{2}\/\d{2}\/\d{4}$/.test(field.value.trim());
      const contentDirection = getContentDirection(field.value.trim());
      const annotationWidth = estimateTextWidth(field.value, fontSize, 24);
      const baseX = contentDirection === 'rtl'
          ? Math.max(0, field.x + field.width - annotationWidth - 6)
          : Math.max(0, field.x + 2);
      const nudgeX = getHorizontalNudge(field.value) + (contentIsDate ? -38 : 0);
      addAnnotation({
        id,
        type: 'text',
        x: baseX,
        y: field.y + 2 + globalYOffset,
        nudgeX,
        nudgeY: 5,
        content: field.value,
        width: annotationWidth,
        lockWidth: true,
        direction: contentDirection,
        fontSize,
        color: '#000000',
        pageIndex: field.pageIndex,
      });
      generatedIds.push(id);
    });

    setAutoFilledAnnotationIds(generatedIds);
    return generatedIds;
  }, [addAnnotation, settings.fontSize]);

  useEffect(() => {
    const unregister = registerGlobalLocalErrorLogging();
    return () => unregister();
  }, []);

  useEffect(() => {
    if (screen !== 'editor') return;

    const measure = () => {
      const el = document.querySelector('[data-pdf-toolbar-root]') as HTMLElement | null;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setToolbarOffset(Math.ceil(rect.bottom + 8));
    };

    measure();

    let observer: ResizeObserver | null = null;
    const el = document.querySelector('[data-pdf-toolbar-root]') as HTMLElement | null;
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => measure());
      observer.observe(el);
    }

    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [screen]);

  useEffect(() => {
    if (!file) return;
    try {
      const payload = {
        signature: {
          name: file.name,
          size: file.size,
          lastModified: file.lastModified,
        },
        annotations,
        currentPage,
        zoomMode,
        userZoomFactor,
        updatedAt: Date.now(),
      };
      localStorage.setItem(SESSION_DRAFT_KEY, JSON.stringify(payload));
    } catch (error) {
      logLocalError({
        type: 'manual',
        message: 'Failed to save local draft',
        stack: error instanceof Error ? error.stack : undefined,
        context: 'autosave',
      });
    }
  }, [file, annotations, currentPage, zoomMode, userZoomFactor]);

  const handleSplashComplete = useCallback(() => {
    // After splash, check if language is selected
    if (isLanguageSelected) {
      setScreen('user-selection');
    } else {
      setScreen('language');
    }
  }, [isLanguageSelected]);

  const handleSelectUser = useCallback((user: UserProfile) => {
    setIsGuest(false);
    setSelectedUser(user);
    setScreen(file ? 'editor' : 'file-upload');
  }, [file]);

  const handleGuestEntry = useCallback(() => {
    setIsGuest(true);
    setSelectedUser(null);
    setScreen(file ? 'editor' : 'file-upload');
  }, [file]);

  const handleCreateUser = useCallback(() => {
    setEditingUser(null);
    setScreen('user-form');
  }, []);

  const handleEditUser = useCallback((user: UserProfile) => {
    setEditingUser(user);
    setScreen('user-form');
  }, []);

  const handleSaveUser = useCallback((data: Omit<UserProfile, 'id' | 'createdAt'>) => {
    if (editingUser) {
      updateUser(editingUser.id, data);
    } else {
      addUser(data);
    }
    setEditingUser(null);
    setScreen('user-selection');
  }, [editingUser, addUser, updateUser]);

  const handleDeleteUser = useCallback((userId: string) => {
    deleteUser(userId);
    if (selectedUser?.id === userId) {
      setSelectedUser(null);
    }
    toast.success('המשתמש נמחק');
  }, [deleteUser, selectedUser]);

  const handleFileSelect = useCallback(async (selectedFile: File) => {
    setFile(selectedFile);
    setAutoFilledAnnotationIds([]);
    setDetectedFields([]);
    setShowDetectedFieldsConfirm(false);
    setShowNoFieldsDialog(false);

    const draftRaw = localStorage.getItem(SESSION_DRAFT_KEY);
    if (draftRaw) {
      try {
        const draft = JSON.parse(draftRaw);
        const sameFile =
          draft?.signature?.name === selectedFile.name &&
          draft?.signature?.size === selectedFile.size &&
          draft?.signature?.lastModified === selectedFile.lastModified;

        if (sameFile && Array.isArray(draft.annotations)) {
          setPendingDraft({
            file: selectedFile,
            annotations: draft.annotations,
            page: typeof draft.currentPage === 'number' ? draft.currentPage : 1,
          });
          setShowDraftRestoreDialog(true);
        }
      } catch (error) {
        logLocalError({
          type: 'manual',
          message: 'Failed to parse local draft',
          stack: error instanceof Error ? error.stack : undefined,
          context: 'draft-parse',
        });
      }
    }
    
    // Load PDF and store reference for text extraction
    try {
      const arrayBuffer = await selectedFile.arrayBuffer();
      const pdfDoc = await pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/standard_fonts/',
        useSystemFonts: true,
        disableFontFace: false,
      }).promise;
      pdfDocRef.current = pdfDoc;

      const firstPage = await pdfDoc.getPage(1);
      const firstViewport = firstPage.getViewport({ scale: 1 });
      setFitScales(computeFitScales(firstViewport.width, firstViewport.height));
      setZoomMode('fit-width');
      setUserZoomFactor(1);

      const activeUser = selectedUser && !isGuest ? selectedUser : null;
      const fields = await detectPdfFormFields(pdfDoc, activeUser);
      const isLikelyXfa = Boolean((pdfDoc as any)?.isPureXfa);

      if (fields.length === 0) {
        if (isLikelyXfa) {
          toast.info(t('toast.xfaNotSupported'));
        }
        setShowNoFieldsDialog(true);
      } else {
        toast.success(t('toast.fieldsDetectedCount', { count: String(fields.length) }));
        setDetectedFields(fields);
        if (activeUser) {
          setShowDetectedFieldsConfirm(true);
        } else {
          toast.info(t('toast.formFieldsDetectedNoProfile'));
        }
      }
    } catch (err) {
      console.error('Error loading PDF:', err);
      logLocalError({
        type: 'manual',
        message: 'Error loading PDF',
        stack: err instanceof Error ? err.stack : undefined,
        context: 'file-select',
      });
    }
    
    // Go directly to editor (auto-fill removed)
    setScreen('editor');
  }, [computeFitScales, selectedUser, isGuest, detectPdfFormFields, t]);

  useEffect(() => {
    if (!isLanguageSelected || !externalPendingFile) return;

    clearAll();
    signatureImagesRef.current.clear();

    void handleFileSelect(externalPendingFile);
    setExternalPendingFile(null);
  }, [isLanguageSelected, externalPendingFile, handleFileSelect, clearAll]);

  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') return;

    let isMounted = true;

    const tryOpenPending = async () => {
      try {
        const pending = await PdfOpen.getPendingPdf();
        if (!isMounted || !pending.available || !pending.base64) return;

        const file = base64ToFile(
          pending.base64,
          pending.fileName || 'opened-file.pdf',
          pending.mimeType || 'application/pdf'
        );

        if (isLanguageSelected) {
          clearAll();
          signatureImagesRef.current.clear();
          await handleFileSelect(file);
        } else {
          setExternalPendingFile(file);
          setScreen('language');
        }
      } catch (error) {
        logLocalError({
          type: 'manual',
          message: 'Failed opening PDF from Android intent',
          stack: error instanceof Error ? error.stack : undefined,
          context: 'android-open-intent',
        });
      }
    };

    void tryOpenPending();

    const onFocus = () => {
      void tryOpenPending();
    };

    window.addEventListener('focus', onFocus);

    return () => {
      isMounted = false;
      window.removeEventListener('focus', onFocus);
    };
  }, [isLanguageSelected, handleFileSelect, clearAll]);

  const handleRestoreDraft = useCallback(() => {
    if (!pendingDraft) return;
    replaceAll(pendingDraft.annotations as any[]);
    setCurrentPage(Math.max(1, pendingDraft.page || 1));
    setShowDraftRestoreDialog(false);
    setPendingDraft(null);
    toast.success('העבודה הקודמת שוחזרה מהמכשיר');
  }, [pendingDraft, replaceAll]);

  const handleDiscardDraft = useCallback(() => {
    localStorage.removeItem(SESSION_DRAFT_KEY);
    setShowDraftRestoreDialog(false);
    setPendingDraft(null);
    toast.info('טיוטה מקומית נמחקה');
  }, []);

  const handlePlaceSignature = useCallback((x: number, y: number) => {
    // First try to use user's saved signature
    if (selectedUser?.signature) {
      addAnnotation({
        id: crypto.randomUUID(),
        type: 'signature',
        x,
        y,
        dataUrl: selectedUser.signature,
        width: 150,
        height: 60,
        pageIndex: currentPage,
      });
    } else if (hasSignature && savedSignature) {
      addAnnotation({
        id: crypto.randomUUID(),
        type: 'signature',
        x,
        y,
        dataUrl: savedSignature,
        width: 150,
        height: 60,
        pageIndex: currentPage,
      });
    } else {
      setPendingSignaturePos({ x, y });
      setSignatureModalOpen(true);
    }
  }, [selectedUser, hasSignature, savedSignature, addAnnotation, currentPage]);

  const handleSaveSignature = useCallback((dataUrl: string) => {
    saveSignature(dataUrl);
    if (pendingSignaturePos) {
      addAnnotation({
        id: crypto.randomUUID(),
        type: 'signature',
        x: pendingSignaturePos.x,
        y: pendingSignaturePos.y,
        dataUrl,
        width: 150,
        height: 60,
        pageIndex: currentPage,
      });
      setPendingSignaturePos(null);
    }
    toast.success('החתימה נשמרה');
  }, [saveSignature, pendingSignaturePos, addAnnotation, currentPage]);

  // Helper function to preload signature and image annotations
  const preloadSignatureImages = useCallback(async () => {
    const imageAnnotations = annotations.filter(a => a.type === 'signature' || a.type === 'image');
    const promises = imageAnnotations.map(async (ann) => {
      if ((ann.type === 'signature' || ann.type === 'image') && !signatureImagesRef.current.has(ann.id)) {
        return new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            signatureImagesRef.current.set(ann.id, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = (ann as any).dataUrl;
        });
      }
    });
    await Promise.all(promises);
  }, [annotations]);

  // Render annotations directly onto a canvas
  const renderAnnotationsToCanvas = useCallback((ctx: CanvasRenderingContext2D, pageAnnotations: typeof annotations, outputScale: number) => {
    pageAnnotations.forEach((ann) => {
      if (ann.type === 'text') {
        ctx.save();
        ctx.font = `${ann.fontSize * outputScale}px Arial`;
        ctx.fillStyle = ann.color;
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        
        const lines = ann.content.split('\n');
        lines.forEach((line, i) => {
          ctx.fillText(line, ann.x * outputScale, (ann.y + 5 + i * ann.fontSize * 1.2) * outputScale);
        });
        ctx.restore();
      } else if (ann.type === 'markX' || ann.type === 'markV') {
        ctx.save();
        const baseSize = 12;
        const size = (baseSize + ann.size * 3) * outputScale;
        ctx.font = `bold ${size * 0.8}px Arial`;
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ann.type === 'markX' ? '✗' : '✓', ann.x * outputScale, ann.y * outputScale);
        ctx.restore();
      } else if (ann.type === 'draw') {
        ctx.save();
        ctx.strokeStyle = ann.color;
        ctx.lineWidth = ann.strokeWidth * outputScale;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ann.paths.forEach((point, i) => {
          if (i === 0) {
            ctx.moveTo(point.x * outputScale, point.y * outputScale);
          } else {
            ctx.lineTo(point.x * outputScale, point.y * outputScale);
          }
        });
        ctx.stroke();
        ctx.restore();
      } else if (ann.type === 'signature' || ann.type === 'image') {
        const img = signatureImagesRef.current.get(ann.id);
        if (img) {
          const rotation = ann.type === 'image' ? (ann.rotation || 0) : 0;
          if (rotation !== 0) {
            ctx.save();
            const cx = (ann.x + ann.width / 2) * outputScale;
            const cy = (ann.y + ann.height / 2) * outputScale;
            ctx.translate(cx, cy);
            ctx.rotate((rotation * Math.PI) / 180);
            ctx.drawImage(
              img,
              (-ann.width / 2) * outputScale,
              (-ann.height / 2) * outputScale,
              ann.width * outputScale,
              ann.height * outputScale
            );
            ctx.restore();
          } else {
            ctx.drawImage(
              img,
              ann.x * outputScale,
              ann.y * outputScale,
              ann.width * outputScale,
              ann.height * outputScale
            );
          }
        }
      }
    });
  }, []);

  const handleDownloadPDF = useCallback(async () => {
    if (!file) {
      toast.error('לא נמצא PDF');
      return;
    }
    
    toast.info('מכין PDF להורדה...');
    
    try {
      await preloadSignatureImages();
      
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/standard_fonts/',
        useSystemFonts: true,
        disableFontFace: false,
      }).promise;
      
      const firstPage = await pdfDoc.getPage(1);
      const firstViewport = firstPage.getViewport({ scale: 2 });
      
      const pdf = new jsPDF({
        orientation: firstViewport.width > firstViewport.height ? 'landscape' : 'portrait',
        unit: 'px',
        format: [firstViewport.width, firstViewport.height],
      });
      
      for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
        if (pageNum > 1) {
          const page = await pdfDoc.getPage(pageNum);
          const viewport = page.getViewport({ scale: 2 });
          pdf.addPage([viewport.width, viewport.height]);
        }
        
        const page = await pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale: 2 });
        
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d')!;
        
        await page.render({
          canvasContext: ctx,
          viewport: viewport,
        }).promise;
        
        const pageAnnotations = annotations.filter(a => a.pageIndex === pageNum);
        renderAnnotationsToCanvas(ctx, pageAnnotations, 2);
        
        const imgData = canvas.toDataURL('image/png');
        pdf.addImage(imgData, 'PNG', 0, 0, viewport.width, viewport.height);
      }
      
      const pdfBlob = pdf.output('blob');
      
      // Store blob and open file name dialog
      pendingBlobRef.current = pdfBlob;
      setPendingDownloadType('pdf');
      setFileNameDialogOpen(true);
      
    } catch (err) {
      console.error('Download PDF error:', err);
      logLocalError({
        type: 'manual',
        message: 'PDF download preparation failed',
        stack: err instanceof Error ? err.stack : undefined,
        context: 'download-pdf',
      });
      toast.error('שגיאה ביצירת PDF');
    }
  }, [file, annotations, preloadSignatureImages, renderAnnotationsToCanvas]);

  const handleDownloadImage = useCallback(async () => {
    if (!file) {
      toast.error('לא נמצא PDF');
      return;
    }
    
    toast.info('מכין תמונה להורדה...');
    
    try {
      await preloadSignatureImages();
      
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/standard_fonts/',
        useSystemFonts: true,
        disableFontFace: false,
      }).promise;
      
      const page = await pdfDoc.getPage(currentPage);
      const viewport = page.getViewport({ scale: 2 });
      
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d')!;
      
      await page.render({
        canvasContext: ctx,
        viewport: viewport,
      }).promise;
      
      const pageAnnotations = annotations.filter(a => a.pageIndex === currentPage);
      renderAnnotationsToCanvas(ctx, pageAnnotations, 2);
      
      const imageBlob = await new Promise<Blob>((resolve) => {
        canvas.toBlob((blob) => resolve(blob!), 'image/png');
      });
      
      // Store blob and open file name dialog
      pendingBlobRef.current = imageBlob;
      setPendingDownloadType('image');
      setFileNameDialogOpen(true);
      
    } catch (err) {
      console.error('Download image error:', err);
      logLocalError({
        type: 'manual',
        message: 'Image download preparation failed',
        stack: err instanceof Error ? err.stack : undefined,
        context: 'download-image',
      });
      toast.error('שגיאה ביצירת תמונה');
    }
  }, [file, currentPage, annotations, preloadSignatureImages, renderAnnotationsToCanvas]);

  const handleFileNameConfirm = useCallback(async (fileName: string) => {
    console.log('[FileNameConfirm] Called with fileName:', fileName);
    console.log('[FileNameConfirm] pendingBlobRef.current:', pendingBlobRef.current);
    console.log('[FileNameConfirm] pendingDownloadType:', pendingDownloadType);
    
    if (!pendingBlobRef.current || !pendingDownloadType) {
      console.error('[FileNameConfirm] Missing blob or type!');
      toast.error('שגיאה - נא לנסות שוב');
      return;
    }
    
    const blob = pendingBlobRef.current;
    const type = pendingDownloadType;
    
    console.log('[FileNameConfirm] Starting download, blob size:', blob.size, 'type:', type);
    
    const result = type === 'pdf' 
      ? await downloadPDF(blob, fileName)
      : await downloadImage(blob, fileName);
    
    console.log('[FileNameConfirm] Download result:', result);
    
    // Clear pending state AFTER download
    pendingBlobRef.current = null;
    setPendingDownloadType(null);
    
    if (result.success) {
      if (result.method === 'capacitor-filesystem') {
        toast.success(type === 'pdf' ? 'PDF נשמר בהצלחה בתיקיית המסמכים' : 'תמונה נשמרה בהצלחה בתיקיית המסמכים');
      } else if (result.method === 'web-share') {
        toast.success(type === 'pdf' ? 'PDF שותף בהצלחה' : 'תמונה שותפה בהצלחה');
      } else {
        toast.success(type === 'pdf' ? 'PDF הוכן בהצלחה' : 'תמונה הוכנה בהצלחה');
      }
    } else {
      toast.error(type === 'pdf' ? 'שגיאה בשמירת PDF' : 'שגיאה בשמירת תמונה');
    }
  }, [pendingDownloadType]);

  const handleAddImage = useCallback((dataUrl: string, width: number, height: number) => {
    addAnnotation({
      id: crypto.randomUUID(),
      type: 'image',
      x: 50,
      y: 100,
      dataUrl,
      width,
      height,
      pageIndex: currentPage,
    });
    setActiveTool('select');
    toast.success('תמונה נוספה');
  }, [addAnnotation, currentPage, setActiveTool]);

  const handleMergeFile = useCallback(async (mergeFile: File) => {
    if (!file) return;
    try {
      toast.info('ממזג קבצים...');
      
      // Load the merge PDF to get its page count
      const arrayBuffer = await mergeFile.arrayBuffer();
      const mergePdfDoc = await pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/standard_fonts/',
        useSystemFonts: true,
        disableFontFace: true,
      }).promise;

      // We'll use PDF-lib or jsPDF to merge - but since we only have jsPDF,
      // we render both PDFs to images and combine into a new PDF
      const originalBuffer = await file.arrayBuffer();
      const originalPdfDoc = await pdfjsLib.getDocument({
        data: originalBuffer,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/standard_fonts/',
        useSystemFonts: true,
        disableFontFace: true,
      }).promise;

      const renderScale = 2; // High-res rendering for quality

      // Get first page dimensions to initialize jsPDF correctly
      const firstOrigPage = await originalPdfDoc.getPage(1);
      const firstVpBase = firstOrigPage.getViewport({ scale: 1 });
      const firstVpHi = firstOrigPage.getViewport({ scale: renderScale });

      const pdf = new jsPDF({
        orientation: firstVpBase.width > firstVpBase.height ? 'landscape' : 'portrait',
        unit: 'pt',
        format: [firstVpBase.width, firstVpBase.height],
      });

      // Render first page at high res
      const firstCanvas = document.createElement('canvas');
      firstCanvas.width = firstVpHi.width;
      firstCanvas.height = firstVpHi.height;
      const firstCtx = firstCanvas.getContext('2d')!;
      await firstOrigPage.render({ canvasContext: firstCtx, viewport: firstVpHi }).promise;
      pdf.addImage(firstCanvas.toDataURL('image/png'), 'PNG', 0, 0, firstVpBase.width, firstVpBase.height);

      // Render remaining original pages
      for (let i = 2; i <= originalPdfDoc.numPages; i++) {
        const page = await originalPdfDoc.getPage(i);
        const vpBase = page.getViewport({ scale: 1 });
        const vpHi = page.getViewport({ scale: renderScale });
        const canvas = document.createElement('canvas');
        canvas.width = vpHi.width;
        canvas.height = vpHi.height;
        const ctx = canvas.getContext('2d')!;
        await page.render({ canvasContext: ctx, viewport: vpHi }).promise;
        pdf.addPage([vpBase.width, vpBase.height]);
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, vpBase.width, vpBase.height);
      }

      // Render merge pages
      for (let i = 1; i <= mergePdfDoc.numPages; i++) {
        const page = await mergePdfDoc.getPage(i);
        const vpBase = page.getViewport({ scale: 1 });
        const vpHi = page.getViewport({ scale: renderScale });
        const canvas = document.createElement('canvas');
        canvas.width = vpHi.width;
        canvas.height = vpHi.height;
        const ctx = canvas.getContext('2d')!;
        await page.render({ canvasContext: ctx, viewport: vpHi }).promise;
        pdf.addPage([vpBase.width, vpBase.height]);
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, vpBase.width, vpBase.height);
      }

      // Convert merged PDF to blob and then to File
      const mergedBlob = pdf.output('blob');
      const mergedFile = new File([mergedBlob], 'merged.pdf', { type: 'application/pdf' });
      
      // Reset and load merged file
      clearAll();
      signatureImagesRef.current.clear();
      setFile(mergedFile);
      setCurrentPage(1);
      setFitScales(computeFitScales(firstVpBase.width, firstVpBase.height));
      setZoomMode('fit-width');
      setUserZoomFactor(1);
      
      toast.success(`מוזג בהצלחה! ${originalPdfDoc.numPages + mergePdfDoc.numPages} עמודים`);
    } catch (err) {
      console.error('Merge error:', err);
      logLocalError({
        type: 'manual',
        message: 'Merge failed',
        stack: err instanceof Error ? err.stack : undefined,
        context: 'merge-pdf',
      });
      toast.error('שגיאה במיזוג קבצים');
    }
  }, [file, clearAll, computeFitScales]);

  const [showNewFileConfirm, setShowNewFileConfirm] = useState(false);

  const handleNewFile = useCallback(() => {
    setShowNewFileConfirm(true);
  }, []);

  const confirmNewFile = useCallback(() => {
    setFile(null);
    setCurrentPage(1);
    setTotalPages(0);
    setFitScales({ fitWidth: 1, fitPage: 1 });
    setZoomMode('fit-width');
    setUserZoomFactor(1);
    setAutoFilledAnnotationIds([]);
    setDetectedFields([]);
    setShowDetectedFieldsConfirm(false);
    setShowNoFieldsDialog(false);
    clearAll();
    localStorage.removeItem(SESSION_DRAFT_KEY);
    signatureImagesRef.current.clear();
    setScreen('file-upload');
    setShowNewFileConfirm(false);
  }, [clearAll]);

  const handleBackToUsers = useCallback(() => {
    setFile(null);
    setCurrentPage(1);
    setTotalPages(0);
    setFitScales({ fitWidth: 1, fitPage: 1 });
    setZoomMode('fit-width');
    setUserZoomFactor(1);
    setAutoFilledAnnotationIds([]);
    setDetectedFields([]);
    setShowDetectedFieldsConfirm(false);
    setShowNoFieldsDialog(false);
    clearAll();
    localStorage.removeItem(SESSION_DRAFT_KEY);
    signatureImagesRef.current.clear();
    setSelectedUser(null);
    setScreen('user-selection');
  }, [clearAll]);

  const handleZoomModeChange = useCallback((mode: ZoomMode) => {
    setZoomMode(mode);
    setUserZoomFactor(1);
  }, []);

  const handleZoomStep = useCallback((delta: number) => {
    const targetScale = clampScale(scale + delta);
    const base = getBaseScaleForMode(zoomMode);
    setUserZoomFactor(targetScale / base);
  }, [scale, getBaseScaleForMode, zoomMode]);

  const handleScaleChange = useCallback((nextScale: number) => {
    const clamped = clampScale(nextScale);
    const base = getBaseScaleForMode(zoomMode);
    setUserZoomFactor(clamped / base);
  }, [getBaseScaleForMode, zoomMode]);

  const handleClearAutoFilledFields = useCallback(() => {
    autoFilledAnnotationIds.forEach((id) => removeAnnotation(id));
    setAutoFilledAnnotationIds([]);
    setShowClearAutoFilledConfirm(false);
    toast.success(t('toast.autoFillCleared'));
  }, [autoFilledAnnotationIds, removeAnnotation, t]);

  const handleConfirmDetectedFieldsAutoFill = useCallback(() => {
    if (!selectedUser || detectedFields.length === 0) {
      setShowDetectedFieldsConfirm(false);
      return;
    }

    const generated = applyAutoFillFromDetectedFields(detectedFields, selectedUser);
    setDetectedFields([]);
    setShowDetectedFieldsConfirm(false);

    if (generated.length > 0) {
      toast.success(t('toast.autoFillFromFields'));
    } else {
      toast.info(t('toast.noMatchingFieldsForProfile'));
    }
  }, [selectedUser, detectedFields, applyAutoFillFromDetectedFields, t]);

  const handleFillDetectedFields = useCallback(() => {
    if (detectedFields.length === 0) {
      toast.info(t('toast.noFormFields'));
      return;
    }
    if (!selectedUser) {
      toast.info(t('toast.selectUserForFieldFill'));
      return;
    }

    const generated = applyAutoFillFromDetectedFields(detectedFields, selectedUser);
    if (generated.length > 0) {
      toast.success(t('toast.autoFillFromFields'));
    } else {
      toast.info(t('toast.noMatchingFieldsForProfile'));
    }
  }, [detectedFields, selectedUser, applyAutoFillFromDetectedFields, t]);

  const handleCreateManualDetectedFields = useCallback(() => {
    if (detectedFields.length === 0) {
      toast.info(t('toast.noFormFields'));
      return;
    }

    const existingText = annotations.filter((a) => a.type === 'text') as Array<{ pageIndex: number; x: number; y: number }>;
    const isNearExistingText = (pageIndex: number, x: number, y: number) => {
      return existingText.some((a) => a.pageIndex === pageIndex && Math.abs(a.x - x) <= 14 && Math.abs(a.y - y) <= 10);
    };

    let created = 0;
    detectedFields.forEach((field) => {
      const x = Math.max(0, field.x + 2);
      const y = Math.max(0, field.y + 2);
      if (isNearExistingText(field.pageIndex, x, y)) return;

      const id = crypto.randomUUID();
      const fontSize = Math.min(settings.fontSize, Math.max(10, Math.floor(field.height * 0.7)));
      addAnnotation({
        id,
        type: 'text',
        x,
        y,
        content: '',
        width: Math.max(46, field.width - 4),
        lockWidth: false,
        direction: 'rtl',
        fontSize,
        color: '#000000',
        pageIndex: field.pageIndex,
      });
      created += 1;
    });

    if (created > 0) {
      setActiveTool('select');
      toast.success(t('toast.manualFieldsCreated', { count: String(created) }));
    } else {
      toast.info(t('toast.manualFieldsAlreadyExist'));
    }
  }, [detectedFields, annotations, settings.fontSize, addAnnotation, setActiveTool, t]);

  const handleSelectUserForFields = useCallback(() => {
    setScreen('user-selection');
  }, []);

  const handleSkipAutoFill = useCallback(() => {
    setDetectedFields([]);
    setShowDetectedFieldsConfirm(false);
  }, []);

  const clearAllLocalData = useCallback(() => {
    localStorage.clear();
    clearLocalErrorLogs();
    clearAll();
    setSelectedUser(null);
    setEditingUser(null);
    setFile(null);
    setCurrentPage(1);
    setTotalPages(0);
    setZoomMode('fit-width');
    setUserZoomFactor(1);
    setAutoFilledAnnotationIds([]);
    setDetectedFields([]);
    setShowDetectedFieldsConfirm(false);
    setShowNoFieldsDialog(false);
    setShowClearLocalDataConfirm(false);
    setScreen('language');
    toast.success('כל המידע המקומי נמחק מהמכשיר');
  }, [clearAll]);

  // Render based on current screen
  if (screen === 'splash') {
    return <SplashScreen onComplete={handleSplashComplete} duration={2500} />;
  }

  if (screen === 'language' || !isLanguageSelected) {
    return <LanguageSelectionScreen />;
  }

  if (screen === 'user-selection') {
    return (
      <UserSelectionScreen
        users={users}
        onSelectUser={handleSelectUser}
        onCreateUser={handleCreateUser}
        onEditUser={handleEditUser}
        onDeleteUser={handleDeleteUser}
        onGuestEntry={handleGuestEntry}
        canAddMore={canAddMore}
        onClearLocalData={() => setShowClearLocalDataConfirm(true)}
      />
    );
  }

  if (screen === 'user-form') {
    return (
      <UserDetailsForm
        user={editingUser}
        onSave={handleSaveUser}
        onBack={() => setScreen('user-selection')}
        isEditing={!!editingUser}
      />
    );
  }

  if (screen === 'file-upload' || !file) {
    return (
      <>
        <FileUpload onFileSelect={handleFileSelect} onBack={handleBackToUsers} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Toolbar
        activeTool={activeTool}
        onToolChange={setActiveTool}
        fontSize={settings.fontSize}
        onFontSizeChange={(v) => updateSetting('fontSize', v)}
        markSize={settings.markSize}
        onMarkSizeChange={(v) => updateSetting('markSize', v)}
        strokeWidth={settings.strokeWidth}
        onStrokeWidthChange={(v) => updateSetting('strokeWidth', v)}
        hasSignature={hasSignature || !!selectedUser?.signature}
        onUseSignature={() => {}}
        onCreateSignature={() => setSignatureModalOpen(true)}
        onDeleteSignature={() => { deleteSignature(); toast.success('החתימה נמחקה'); }}
        onDownloadPDF={handleDownloadPDF}
        onDownloadImage={handleDownloadImage}
        onClearAll={() => {
          clearAll();
          setAutoFilledAnnotationIds([]);
          toast.success('כל ההערות נמחקו');
        }}
        hasAutoFilledFields={autoFilledAnnotationIds.length > 0}
        onClearAutoFilledFields={() => setShowClearAutoFilledConfirm(true)}
        hasDetectedFields={detectedFields.length > 0}
        onFillDetectedFields={handleFillDetectedFields}
        onCreateManualDetectedFields={handleCreateManualDetectedFields}
        onSelectUserForFields={handleSelectUserForFields}
        scale={scale}
        zoomPercent={Math.round(userZoomFactor * 100)}
        zoomMode={zoomMode}
        onZoomModeChange={handleZoomModeChange}
        onZoomIn={() => handleZoomStep(0.25)}
        onZoomOut={() => handleZoomStep(-0.25)}
        onUndo={undo}
        onRedo={redo}
        canUndo={canUndo}
        canRedo={canRedo}
        onNewFile={handleNewFile}
        onAddImage={handleAddImage}
        onMergeFile={handleMergeFile}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />

      <PDFViewer
        file={file}
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        totalPages={totalPages}
        onTotalPagesChange={setTotalPages}
        scale={scale}
        onScaleChange={handleScaleChange}
        annotations={annotations}
        onAnnotationAdd={addAnnotation}
        onAnnotationUpdate={updateAnnotation}
        onAnnotationRemove={removeAnnotation}
        selectedId={selectedId}
        onSelect={setSelectedId}
        activeTool={activeTool}
        toolSettings={settings}
        onPlaceSignature={handlePlaceSignature}
        currentUser={selectedUser}
        topOffset={toolbarOffset}
        formFieldHighlights={detectedFields}
      />

      <SignatureModal
        isOpen={signatureModalOpen}
        onClose={() => setSignatureModalOpen(false)}
        onSave={handleSaveSignature}
      />

      <FileNameDialog
        open={fileNameDialogOpen}
        onOpenChange={setFileNameDialogOpen}
        defaultFileName="מסמך"
        fileExtension={pendingDownloadType === 'pdf' ? 'pdf' : 'png'}
        onConfirm={handleFileNameConfirm}
        title={pendingDownloadType === 'pdf' ? 'בחר שם ל-PDF' : 'בחר שם לתמונה'}
      />

      <AlertDialog open={showNewFileConfirm} onOpenChange={setShowNewFileConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>פתיחת קובץ חדש</AlertDialogTitle>
            <AlertDialogDescription>
              כל העבודה הנוכחית תימחק. האם להמשיך?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse gap-2">
            <AlertDialogAction onClick={confirmNewFile}>כן, המשך</AlertDialogAction>
            <AlertDialogCancel>ביטול</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showDraftRestoreDialog} onOpenChange={setShowDraftRestoreDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>נמצאה טיוטה מקומית</AlertDialogTitle>
            <AlertDialogDescription>
              נמצאה עבודה קודמת על אותו קובץ במכשיר. האם לשחזר אותה?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse gap-2">
            <AlertDialogAction onClick={handleRestoreDraft}>שחזר</AlertDialogAction>
            <AlertDialogCancel onClick={handleDiscardDraft}>התחל מחדש</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showClearLocalDataConfirm} onOpenChange={setShowClearLocalDataConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>מחיקת כל המידע המקומי</AlertDialogTitle>
            <AlertDialogDescription>
              פעולה זו מוחקת מהמכשיר את כל המשתמשים, החתימות, ההעדפות והטיוטות המקומיות. אין שליחה לשרת.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse gap-2">
            <AlertDialogAction onClick={clearAllLocalData}>מחק הכל</AlertDialogAction>
            <AlertDialogCancel>ביטול</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showClearAutoFilledConfirm} onOpenChange={setShowClearAutoFilledConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>מעבר לעריכה ידנית</AlertDialogTitle>
            <AlertDialogDescription>
              למחוק את כל השדות שמולאו אוטומטית ולהתחיל מילוי ידני מחדש?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse gap-2">
            <AlertDialogAction onClick={handleClearAutoFilledFields}>כן, מחק שדות אוטומטיים</AlertDialogAction>
            <AlertDialogCancel>ביטול</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showDetectedFieldsConfirm} onOpenChange={setShowDetectedFieldsConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>זוהו שדות למילוי</AlertDialogTitle>
            <AlertDialogDescription>
              השדות המודגשים בירוק זוהו כניתנים למילוי. האם למלא אותם אוטומטית לפי פרטי המשתמש?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse gap-2">
            <AlertDialogAction onClick={handleConfirmDetectedFieldsAutoFill}>מלא אוטומטית</AlertDialogAction>
            <AlertDialogCancel onClick={handleSkipAutoFill}>מלא ידנית</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showNoFieldsDialog} onOpenChange={setShowNoFieldsDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>לא זוהו שדות למילוי אוטומטי</AlertDialogTitle>
            <AlertDialogDescription>
              הקובץ הזה לא כולל שדות טופס שניתנים לזיהוי, לכן יש למלא ידנית.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse gap-2">
            <AlertDialogAction>הבנתי</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
