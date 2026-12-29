import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./components/reportError";
import "./lib/staleBuild";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
