import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/theme.css";

/**
 * Punto de entrada de la aplicación React (equivalente a "public static void main(String[] args)" en Java).
 * Monta el árbol de componentes dentro de <div id="root"> en index.html.
 */
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
