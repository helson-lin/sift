import React from "react";
import ReactDOM from "react-dom/client";
import { isMyGo } from "mygo-runtime";
import "./index.css";
import App from "./App";
import { isWindowsPlatform } from "./utils/platform";

const useCssRounded =
  (isMyGo() && isWindowsPlatform()) ||
  new URLSearchParams(window.location.search).get("win-css-rounded") === "1";
document.documentElement.classList.toggle("win-css-rounded", useCssRounded);

const rootEl = document.getElementById("root");
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
