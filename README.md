# PDF Form Filler App

A full-featured PDF form filler application with text annotations, checkmarks (✗/✓), freehand drawing, signature support, and AI-powered field detection.

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ (with npm)
- Git

### Installation

```bash
# Clone the repository
git clone <YOUR_GIT_URL>
cd <YOUR_PROJECT_NAME>

# Install dependencies
npm install

# Start development server
npm run dev
```

The app will be available at `http://localhost:8080`

### Build for Production

```bash
npm run build
npm run preview  # Preview production build
```

---

## 📁 Project Structure

```
src/
├── components/
│   ├── pdf/                    # PDF-specific components
│   │   ├── PDFViewer.tsx       # [1] PDF loading & rendering
│   │   ├── AnnotationLayer.tsx # [2] Editing layer (text, marks, draw, signatures)
│   │   ├── PDFEditor.tsx       # [3] Main editor + export logic
│   │   ├── Toolbar.tsx         # Tool selection UI
│   │   ├── FileUpload.tsx      # File upload dropzone
│   │   └── SignatureModal.tsx  # Signature drawing modal
│   ├── user/                   # User management components
│   │   ├── UserSelectionScreen.tsx
│   │   ├── UserDetailsForm.tsx
│   │   └── AutoFillDialog.tsx
│   ├── ui/                     # Reusable UI components (shadcn/ui)
│   └── pwa/                    # PWA install prompt
├── hooks/
│   ├── useAnnotations.ts       # Annotation state management + undo/redo
│   ├── useToolSettings.ts      # Tool settings (font size, colors, etc.)
│   ├── useSavedSignature.ts    # Signature persistence (localStorage)
│   ├── useUsers.ts             # Multi-user profile management
│   └── useAIFieldDetection.ts  # AI-powered form field detection
├── types/
│   ├── pdf.ts                  # Annotation type definitions
│   └── user.ts                 # User profile types
├── pages/
│   ├── Index.tsx               # Main app entry
│   └── NotFound.tsx            # 404 page
├── lib/
│   └── utils.ts                # Utility functions (cn, etc.)
└── index.css                   # Global styles + Tailwind

supabase/
└── functions/
    └── detect-form-fields/     # Edge function for AI field detection
        └── index.ts
```

---

## 🏗️ Architecture Overview

### 1️⃣ PDF Loading & Rendering (`PDFViewer.tsx`)

Uses **pdfjs-dist** (Mozilla's PDF.js) for PDF parsing and rendering:

```typescript
// Key features:
- Loads PDF from File object using arrayBuffer
- Renders pages to HTML Canvas with HiDPI support
- Uses transform matrix for sharp rendering on Retina displays
- Configures cMaps for Hebrew/Arabic text support
- Handles pinch-to-zoom gestures on mobile
```

**Configuration for proper text rendering:**
```typescript
pdfjsLib.getDocument({
  data: arrayBuffer,
  cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
  cMapPacked: true,
  useSystemFonts: true,
  disableFontFace: true,
})
```

### 2️⃣ Editing Layer (`AnnotationLayer.tsx`)

Overlay system for interactive annotations:

| Annotation Type | Description |
|----------------|-------------|
| `text` | Auto-resizing RTL textarea, customizable font size/color |
| `markX` | ✗ checkmark in 10 sizes |
| `markV` | ✓ checkmark in 10 sizes |
| `draw` | Freehand SVG paths with stroke width/color |
| `signature` | Drawn signatures saved as data URLs |

**Coordinate System:**
- All coordinates stored normalized to `scale=1`
- Scaled for display: `position * scale`
- Ensures annotations maintain position across zoom levels

**Drag & Drop:**
- Uses native mouse/touch events
- Calculates delta and updates position in real-time

### 3️⃣ Export/Save (`PDFEditor.tsx`)

Exports edited PDFs with annotations "flattened" into the document:

```typescript
// Export process:
1. Load original PDF with pdfjs-dist
2. Create jsPDF document with matching dimensions
3. For each page:
   a. Render PDF page to canvas at 2x scale (for quality)
   b. Render annotations directly onto same canvas
   c. Convert canvas to JPEG and add to jsPDF
4. Save as downloadable PDF file
```

**Supported export formats:**
- **PDF**: All pages with annotations flattened
- **PNG**: Current page only as high-res image

---

## 📦 Libraries Used

| Library | Version | Purpose |
|---------|---------|---------|
| **pdfjs-dist** | ^4.0.379 | PDF parsing and rendering (Mozilla PDF.js) |
| **jspdf** | ^2.5.1 | PDF generation for export |
| **react** | ^18.3.1 | UI framework |
| **tailwindcss** | ^3.x | Styling |
| **shadcn/ui** | - | UI component library |
| **lucide-react** | ^0.462.0 | Icons |
| **sonner** | ^1.7.4 | Toast notifications |
| **vite-plugin-pwa** | ^1.2.0 | PWA support |

**Note:** This project does NOT use fabric.js or Konva - annotations are rendered using native DOM elements and SVG.

---

## 🎨 Key Features

### Multi-User Profiles
- Store up to 4 user profiles in localStorage
- Each profile has: Name, ID, Phone, Email, Address, City, Signature
- Quick switch between users

### AI Field Detection
- Analyzes PDF text to identify form fields
- Detects: Name, ID Number, Phone, Email, Address, City
- Suggests signature placement area
- Supports Hebrew/English language detection

### Annotation Tools
- **Text**: Click to add, auto-focus for immediate typing
- **Checkmarks (X/V)**: 10 size options for different form boxes
- **Freehand Draw**: Stroke width and color customization
- **Signature**: Draw once, save permanently, reuse instantly

### Export Options
- **PDF**: Generates new PDF with all annotations burned in
- **PNG**: High-resolution image of current page

### PWA Support
- Installable on mobile devices
- Works offline after initial load

---

## 🔧 Configuration Files

| File | Purpose |
|------|---------|
| `vite.config.ts` | Vite build config with PWA plugin |
| `tailwind.config.ts` | Tailwind CSS configuration |
| `tsconfig.json` | TypeScript configuration |
| `supabase/config.toml` | Supabase/Cloud configuration |

---

## 📝 Type Definitions

```typescript
// src/types/pdf.ts

type Annotation = TextAnnotation | MarkAnnotation | DrawAnnotation | SignatureAnnotation;

interface TextAnnotation {
  id: string;
  type: 'text';
  x: number;
  y: number;
  content: string;
  fontSize: number;
  color: string;
  pageIndex: number;
}

interface MarkAnnotation {
  id: string;
  type: 'markX' | 'markV';
  x: number;
  y: number;
  size: number;
  pageIndex: number;
}

interface DrawAnnotation {
  id: string;
  type: 'draw';
  paths: { x: number; y: number }[];
  strokeWidth: number;
  color: string;
  pageIndex: number;
}

interface SignatureAnnotation {
  id: string;
  type: 'signature';
  x: number;
  y: number;
  dataUrl: string;
  width: number;
  height: number;
  pageIndex: number;
}
```

---

## 🌐 Deployment

### Lovable
Click **Publish** in the Lovable editor.

### Self-Hosted
```bash
npm run build
# Deploy the `dist/` folder to any static hosting (Vercel, Netlify, etc.)
```

---

## 📄 License

MIT License - See LICENSE file for details.
