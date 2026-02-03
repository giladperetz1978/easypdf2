import React, { useState, useCallback, useRef, useEffect } from 'react';
import { FileUpload } from './FileUpload';
import { PDFViewer } from './PDFViewer';
import { Toolbar } from './Toolbar';
import { SignatureModal } from './SignatureModal';
import { LoadingScreen } from './LoadingScreen';
import { SplashScreen } from './SplashScreen';
import { UserSelectionScreen } from '@/components/user/UserSelectionScreen';
import { UserDetailsForm } from '@/components/user/UserDetailsForm';
import { AutoFillDialog } from '@/components/user/AutoFillDialog';
import { LanguageSelectionScreen } from '@/components/LanguageSelectionScreen';
import { useAnnotations } from '@/hooks/useAnnotations';
import { useToolSettings } from '@/hooks/useToolSettings';
import { useSavedSignature } from '@/hooks/useSavedSignature';
import { useUsers } from '@/hooks/useUsers';
import { useAIFieldDetection } from '@/hooks/useAIFieldDetection';
import { useLanguage } from '@/i18n/LanguageContext';
import { jsPDF } from 'jspdf';
import * as pdfjsLib from 'pdfjs-dist';
import { toast } from 'sonner';
import type { UserProfile } from '@/types/user';

type Screen = 'splash' | 'language' | 'user-selection' | 'user-form' | 'file-upload' | 'editor';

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
  const [showAutoFillDialog, setShowAutoFillDialog] = useState(false);
  const [isGuest, setIsGuest] = useState(false);
  
  const [file, setFile] = useState<File | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [scale, setScale] = useState(1);
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [pendingSignaturePos, setPendingSignaturePos] = useState<{x: number, y: number} | null>(null);
  const signatureImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());

  const { users, addUser, updateUser, deleteUser, canAddMore } = useUsers();
  const { annotations, selectedId, setSelectedId, addAnnotation, updateAnnotation, removeAnnotation, clearAll, undo, redo, canUndo, canRedo } = useAnnotations();
  const { activeTool, setActiveTool, settings, updateSetting } = useToolSettings();
  const { savedSignature, saveSignature, deleteSignature, hasSignature } = useSavedSignature();
  const { detectFields, isDetecting } = useAIFieldDetection();
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);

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
    setScreen('file-upload');
  }, []);

  const handleGuestEntry = useCallback(() => {
    setIsGuest(true);
    setSelectedUser(null);
    setScreen('file-upload');
  }, []);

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
    
    // Load PDF and store reference for text extraction
    try {
      const arrayBuffer = await selectedFile.arrayBuffer();
      const pdfDoc = await pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/standard_fonts/',
        useSystemFonts: true,
        disableFontFace: true,
      }).promise;
      pdfDocRef.current = pdfDoc;
    } catch (err) {
      console.error('Error loading PDF:', err);
    }
    
    // Go directly to editor (auto-fill removed)
    setScreen('editor');
  }, []);

  const handleAutoFillConfirm = useCallback(async () => {
    if (!selectedUser || !pdfDocRef.current) {
      setShowAutoFillDialog(false);
      setScreen('editor');
      return;
    }

    try {
      // Extract text from first page
      const page = await pdfDocRef.current.getPage(1);
      const textContent = await page.getTextContent();
      const pdfText = textContent.items
        .map((item: any) => item.str)
        .join(' ');
      
      const viewport = page.getViewport({ scale: 1 });
      const pageWidth = viewport.width;
      const pageHeight = viewport.height;

      // Use AI to detect fields
      const detection = await detectFields(pdfText, pageWidth, pageHeight);
      
      setShowAutoFillDialog(false);
      setScreen('editor');

      if (detection && detection.fields.length > 0) {
        // Map user data to field types
        const userDataMap: Record<string, string> = {
          firstName: selectedUser.firstName,
          lastName: selectedUser.lastName,
          idNumber: selectedUser.idNumber || '',
          phone: selectedUser.phone || '',
          email: selectedUser.email || '', // Always English
          address: selectedUser.address || '',
          city: selectedUser.city || '',
        };

        // Add annotations at detected positions
        detection.fields.forEach((field) => {
          const value = userDataMap[field.fieldType];
          if (value) {
            addAnnotation({
              id: crypto.randomUUID(),
              type: 'text',
              x: field.x,
              y: field.y,
              content: value,
              fontSize: settings.fontSize,
              color: '#000000',
              pageIndex: 1,
            });
          }
        });

        // Add signature at detected signature area
        if (detection.signatureArea && selectedUser.signature) {
          addAnnotation({
            id: crypto.randomUUID(),
            type: 'signature',
            x: detection.signatureArea.x,
            y: detection.signatureArea.y,
            dataUrl: selectedUser.signature,
            width: 150,
            height: 60,
            pageIndex: 1,
          });
        }

        toast.success(`זוהו ${detection.fields.length} שדות והפרטים מולאו אוטומטית`);
      } else {
        // Fallback: place fields in default positions
        const baseY = 50;
        const lineHeight = 30;
        let yPos = baseY;

        const fieldsToAdd = [
          { value: `${selectedUser.firstName} ${selectedUser.lastName}` },
          { value: selectedUser.idNumber },
          { value: selectedUser.phone },
          { value: selectedUser.email },
          { value: `${selectedUser.address}, ${selectedUser.city}` },
        ].filter(f => f.value && f.value.trim() && f.value !== ', ');

        fieldsToAdd.forEach((field) => {
          addAnnotation({
            id: crypto.randomUUID(),
            type: 'text',
            x: 50,
            y: yPos,
            content: field.value,
            fontSize: settings.fontSize,
            color: '#000000',
            pageIndex: 1,
          });
          yPos += lineHeight;
        });

        if (selectedUser.signature) {
          addAnnotation({
            id: crypto.randomUUID(),
            type: 'signature',
            x: 50,
            y: yPos + 20,
            dataUrl: selectedUser.signature,
            width: 150,
            height: 60,
            pageIndex: 1,
          });
        }

        toast.info('לא זוהו שדות - הפרטים הוצבו במיקום ברירת מחדל');
      }
    } catch (err) {
      console.error('Auto-fill error:', err);
      setShowAutoFillDialog(false);
      setScreen('editor');
      toast.error('שגיאה בזיהוי שדות');
    }
  }, [selectedUser, detectFields, addAnnotation, settings.fontSize]);

  const handleAutoFillCancel = useCallback(() => {
    setShowAutoFillDialog(false);
    setScreen('editor');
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

  // Helper function to preload signature images
  const preloadSignatureImages = useCallback(async () => {
    const signatureAnnotations = annotations.filter(a => a.type === 'signature');
    const promises = signatureAnnotations.map(async (ann) => {
      if (ann.type === 'signature' && !signatureImagesRef.current.has(ann.id)) {
        return new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            signatureImagesRef.current.set(ann.id, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = ann.dataUrl;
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
          ctx.fillText(line, (ann.x + 32) * outputScale, (ann.y + 5 + i * ann.fontSize * 1.2) * outputScale);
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
      } else if (ann.type === 'signature') {
        const img = signatureImagesRef.current.get(ann.id);
        if (img) {
          ctx.drawImage(
            img,
            ann.x * outputScale,
            ann.y * outputScale,
            ann.width * outputScale,
            ann.height * outputScale
          );
        }
      }
    });
  }, []);

  const handleDownloadPDF = useCallback(async () => {
    if (!file) {
      toast.error('לא נמצא PDF');
      return;
    }
    
    console.log('[Download PDF] Starting...');
    toast.info('מכין PDF להורדה...');
    
    try {
      // Preload signature images first
      await preloadSignatureImages();
      console.log('[Download PDF] Signatures preloaded');
      
      // Load the original PDF
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/standard_fonts/',
        useSystemFonts: true,
        disableFontFace: true,
      }).promise;
      console.log('[Download PDF] PDF loaded, pages:', pdfDoc.numPages);
      
      // Create jsPDF document
      const firstPage = await pdfDoc.getPage(1);
      const firstViewport = firstPage.getViewport({ scale: 2 });
      
      const pdf = new jsPDF({
        orientation: firstViewport.width > firstViewport.height ? 'landscape' : 'portrait',
        unit: 'px',
        format: [firstViewport.width, firstViewport.height],
      });
      
      // Render each page
      for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
        if (pageNum > 1) {
          const page = await pdfDoc.getPage(pageNum);
          const viewport = page.getViewport({ scale: 2 });
          pdf.addPage([viewport.width, viewport.height]);
        }
        
        const page = await pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale: 2 });
        
        // Create canvas for this page
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d')!;
        
        // Render PDF page
        await page.render({
          canvasContext: ctx,
          viewport: viewport,
        }).promise;
        
        // Render annotations for this page
        const pageAnnotations = annotations.filter(a => a.pageIndex === pageNum);
        renderAnnotationsToCanvas(ctx, pageAnnotations, 2);
        
        // Add to PDF
        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        pdf.addImage(imgData, 'JPEG', 0, 0, viewport.width, viewport.height);
      }
      console.log('[Download PDF] PDF generated');
      
      // Generate PDF blob
      const pdfBlob = pdf.output('blob');
      const fileName = 'document.pdf';
      console.log('[Download PDF] Blob created, size:', pdfBlob.size, 'bytes');
      
      // Convert blob to base64 data URL for Android WebView compatibility
      const blobToDataUrl = (blob: Blob): Promise<string> => {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      };
      
      // Method 1: Try File System Access API (Save As dialog) - best for desktop browsers
      if ('showSaveFilePicker' in window) {
        console.log('[Download PDF] Trying showSaveFilePicker...');
        try {
          const handle = await (window as any).showSaveFilePicker({
            suggestedName: fileName,
            types: [{
              description: 'PDF Document',
              accept: { 'application/pdf': ['.pdf'] },
            }],
          });
          const writable = await handle.createWritable();
          await writable.write(pdfBlob);
          await writable.close();
          console.log('[Download PDF] showSaveFilePicker SUCCESS');
          toast.success('PDF נשמר בהצלחה');
          return;
        } catch (saveError: any) {
          console.log('[Download PDF] showSaveFilePicker failed:', saveError.name, saveError.message);
          if (saveError.name === 'AbortError') {
            return; // User cancelled
          }
        }
      }
      
      // Method 2: Try Share API for mobile (especially Android apps)
      if (navigator.share) {
        console.log('[Download PDF] Trying navigator.share...');
        try {
          const pdfFile = new File([pdfBlob], fileName, { type: 'application/pdf' });
          const canShareFiles = navigator.canShare && navigator.canShare({ files: [pdfFile] });
          console.log('[Download PDF] canShare files:', canShareFiles);
          
          if (canShareFiles) {
            await navigator.share({
              files: [pdfFile],
              title: fileName,
            });
            console.log('[Download PDF] navigator.share SUCCESS');
            toast.success('PDF שותף בהצלחה');
            return;
          }
        } catch (shareError: any) {
          console.log('[Download PDF] navigator.share failed:', shareError.name, shareError.message);
          if (shareError.name === 'AbortError') {
            return;
          }
        }
      }
      
      // Method 3: Try opening data URL in new window/tab (works in some WebViews)
      console.log('[Download PDF] Trying data URL in new window...');
      try {
        const dataUrl = await blobToDataUrl(pdfBlob);
        console.log('[Download PDF] Data URL created, length:', dataUrl.length);
        
        // Try to open in new window - might trigger download or show PDF viewer
        const newWindow = window.open('', '_blank');
        if (newWindow) {
          newWindow.location.href = dataUrl;
          console.log('[Download PDF] Opened in new window');
          toast.success('PDF הוכן בהצלחה');
          return;
        }
      } catch (dataUrlError) {
        console.log('[Download PDF] Data URL method failed:', dataUrlError);
      }
      
      // Method 4: Create download link with data URL (more compatible with WebViews)
      console.log('[Download PDF] Trying download link with data URL...');
      try {
        const dataUrl = await blobToDataUrl(pdfBlob);
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = fileName;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.style.display = 'none';
        document.body.appendChild(link);
        
        // Use setTimeout to ensure DOM is ready
        setTimeout(() => {
          link.click();
          console.log('[Download PDF] Download link clicked (data URL)');
          setTimeout(() => {
            document.body.removeChild(link);
          }, 2000);
        }, 100);
        
        toast.success('PDF הוכן בהצלחה');
        return;
      } catch (linkError) {
        console.log('[Download PDF] Data URL link method failed:', linkError);
      }
      
      // Method 5: Final fallback - blob URL download
      console.log('[Download PDF] Final fallback: blob URL download...');
      const url = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      console.log('[Download PDF] Blob URL link clicked');
      
      setTimeout(() => {
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }, 2000);
      
      toast.success('PDF הוכן בהצלחה');
      
    } catch (err) {
      console.error('[Download PDF] CRITICAL ERROR:', err);
      toast.error('שגיאה ביצירת PDF');
    }
  }, [file, annotations, preloadSignatureImages, renderAnnotationsToCanvas]);

  const handleDownloadImage = useCallback(async () => {
    if (!file) {
      toast.error('לא נמצא PDF');
      return;
    }
    
    console.log('[Download Image] Starting...');
    toast.info('מכין תמונה להורדה...');
    
    try {
      // Preload signature images first
      await preloadSignatureImages();
      console.log('[Download Image] Signatures preloaded');
      
      // Load the original PDF
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/standard_fonts/',
        useSystemFonts: true,
        disableFontFace: true,
      }).promise;
      console.log('[Download Image] PDF loaded');
      
      // Render current page
      const page = await pdfDoc.getPage(currentPage);
      const viewport = page.getViewport({ scale: 2 });
      
      // Create canvas
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d')!;
      
      // Render PDF page
      await page.render({
        canvasContext: ctx,
        viewport: viewport,
      }).promise;
      console.log('[Download Image] Page rendered');
      
      // Render annotations for this page
      const pageAnnotations = annotations.filter(a => a.pageIndex === currentPage);
      renderAnnotationsToCanvas(ctx, pageAnnotations, 2);
      console.log('[Download Image] Annotations rendered');
      
      // Generate image blob
      const imageBlob = await new Promise<Blob>((resolve) => {
        canvas.toBlob((blob) => resolve(blob!), 'image/png');
      });
      const fileName = `document-page-${currentPage}.png`;
      console.log('[Download Image] Blob created, size:', imageBlob.size, 'bytes');
      
      // Convert blob to base64 data URL for Android WebView compatibility
      const blobToDataUrl = (blob: Blob): Promise<string> => {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      };
      
      // Method 1: Try File System Access API (Save As dialog) - best for desktop browsers
      if ('showSaveFilePicker' in window) {
        console.log('[Download Image] Trying showSaveFilePicker...');
        try {
          const handle = await (window as any).showSaveFilePicker({
            suggestedName: fileName,
            types: [{
              description: 'PNG Image',
              accept: { 'image/png': ['.png'] },
            }],
          });
          const writable = await handle.createWritable();
          await writable.write(imageBlob);
          await writable.close();
          console.log('[Download Image] showSaveFilePicker SUCCESS');
          toast.success('תמונה נשמרה בהצלחה');
          return;
        } catch (saveError: any) {
          console.log('[Download Image] showSaveFilePicker failed:', saveError.name, saveError.message);
          if (saveError.name === 'AbortError') {
            return;
          }
        }
      }
      
      // Method 2: Try Share API for mobile (especially Android apps)
      if (navigator.share) {
        console.log('[Download Image] Trying navigator.share...');
        try {
          const imageFile = new File([imageBlob], fileName, { type: 'image/png' });
          const canShareFiles = navigator.canShare && navigator.canShare({ files: [imageFile] });
          console.log('[Download Image] canShare files:', canShareFiles);
          
          if (canShareFiles) {
            await navigator.share({
              files: [imageFile],
              title: fileName,
            });
            console.log('[Download Image] navigator.share SUCCESS');
            toast.success('תמונה שותפה בהצלחה');
            return;
          }
        } catch (shareError: any) {
          console.log('[Download Image] navigator.share failed:', shareError.name, shareError.message);
          if (shareError.name === 'AbortError') {
            return;
          }
        }
      }
      
      // Method 3: Try opening data URL in new window/tab (works in some WebViews)
      console.log('[Download Image] Trying data URL in new window...');
      try {
        const dataUrl = await blobToDataUrl(imageBlob);
        console.log('[Download Image] Data URL created, length:', dataUrl.length);
        
        const newWindow = window.open('', '_blank');
        if (newWindow) {
          newWindow.location.href = dataUrl;
          console.log('[Download Image] Opened in new window');
          toast.success('תמונה הוכנה בהצלחה');
          return;
        }
      } catch (dataUrlError) {
        console.log('[Download Image] Data URL method failed:', dataUrlError);
      }
      
      // Method 4: Create download link with data URL (more compatible with WebViews)
      console.log('[Download Image] Trying download link with data URL...');
      try {
        const dataUrl = await blobToDataUrl(imageBlob);
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = fileName;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.style.display = 'none';
        document.body.appendChild(link);
        
        setTimeout(() => {
          link.click();
          console.log('[Download Image] Download link clicked (data URL)');
          setTimeout(() => {
            document.body.removeChild(link);
          }, 2000);
        }, 100);
        
        toast.success('תמונה הוכנה בהצלחה');
        return;
      } catch (linkError) {
        console.log('[Download Image] Data URL link method failed:', linkError);
      }
      
      // Method 5: Final fallback - blob URL download
      console.log('[Download Image] Final fallback: blob URL download...');
      const url = URL.createObjectURL(imageBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      console.log('[Download Image] Blob URL link clicked');
      
      setTimeout(() => {
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }, 2000);
      
      toast.success('תמונה הוכנה בהצלחה');
      
    } catch (err) {
      console.error('[Download Image] CRITICAL ERROR:', err);
      toast.error('שגיאה ביצירת תמונה');
    }
  }, [file, currentPage, annotations, preloadSignatureImages, renderAnnotationsToCanvas]);

  const handleNewFile = useCallback(() => {
    setFile(null);
    setCurrentPage(1);
    setTotalPages(0);
    clearAll();
    signatureImagesRef.current.clear();
    setScreen('file-upload');
  }, [clearAll]);

  const handleBackToUsers = useCallback(() => {
    setFile(null);
    setCurrentPage(1);
    setTotalPages(0);
    clearAll();
    signatureImagesRef.current.clear();
    setSelectedUser(null);
    setScreen('user-selection');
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
        {isDetecting && (
          <LoadingScreen 
            message="מזהה שדות במסמך..." 
            subMessage="ממלא פרטים אוטומטית"
          />
        )}
        <AutoFillDialog
          isOpen={showAutoFillDialog && !isDetecting}
          user={selectedUser}
          onConfirm={handleAutoFillConfirm}
          onCancel={handleAutoFillCancel}
          isLoading={isDetecting}
        />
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
        onClearAll={() => { clearAll(); toast.success('כל ההערות נמחקו'); }}
        scale={scale}
        onZoomIn={() => setScale(s => Math.min(3, s + 0.25))}
        onZoomOut={() => setScale(s => Math.max(0.5, s - 0.25))}
        onUndo={undo}
        onRedo={redo}
        canUndo={canUndo}
        canRedo={canRedo}
        onNewFile={handleNewFile}
      />

      <PDFViewer
        file={file}
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        totalPages={totalPages}
        onTotalPagesChange={setTotalPages}
        scale={scale}
        onScaleChange={setScale}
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
      />

      <SignatureModal
        isOpen={signatureModalOpen}
        onClose={() => setSignatureModalOpen(false)}
        onSave={handleSaveSignature}
      />
    </div>
  );
}
