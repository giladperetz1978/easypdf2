import { createRoot } from "react-dom/client";
import * as pdfjsLib from 'pdfjs-dist';
import App from "./App.tsx";
import "./index.css";

// Set up PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.worker.min.js';

createRoot(document.getElementById("root")!).render(<App />);
