import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import JournalFinder from "../app/JournalFinder";
import "../app/globals.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Missing root element");
}

createRoot(root).render(
  <StrictMode>
    <JournalFinder />
  </StrictMode>,
);
