import React, {useEffect, useState, useRef, useCallback} from 'react';
import {createRoot} from 'react-dom/client';
import {Card} from '@heroui/react/card';
import {TextField} from '@heroui/react/textfield';
import {Label} from '@heroui/react/label';
import {Tabs} from '@heroui/react/tabs';
import {Modal} from '@heroui/react/modal';
import {Spinner} from '@heroui/react/spinner';
import {LayoutDashboard, Settings2, Activity, Copy, Play, RotateCw, Square, Check, X, Plus, BookOpen, Download, LogOut, Server, Globe, Cpu, Terminal, Folder, Network, Link2, ArrowUpRight, Maximize2, Minimize2} from 'lucide-react';
import {Guide} from './guide.jsx';
import {startPolling} from './polling.mjs';
import {gpuMetrics} from './gpu.mjs';
import {ToolPanel} from './tool-draft.jsx';
import {
  OynProvider, CeramicCard, CeramicButton, CeramicButtonGroup, CeramicRecess, CeramicInput,
  CeramicNavIndicator, CeramicTabsList, CeramicTabsIndicator, CeramicToggle, CeramicModalDialog
} from './ceramic.jsx';

const pages = [['overview','概览',LayoutDashboard],['monitor','运行监控',Activity],['config','配置',Settings2],['guide','使用指南',BookOpen]];
async function api(route, body, signal, timeout = 30000) {
  const response = await fetch('/api/'+route, {
    method: body===undefined?'GET':'POST',
    headers: {'Content-Type':'application/json','X-MCP-Manager':'1'},
    signal: signal ? AbortSignal.any([signal,AbortSignal.timeout(timeout)]) : AbortSignal.timeout(timeout),
    ...(body===undefined?{}:{body:JSON.stringify(body)})
  });
  const data = await response.json(); if(!response.ok) throw Error(data.error||'请求失败'); return data;
}
function useAuto(task, enabled, interval, onError) {
  useEffect(()=>{if(enabled)return startPolling(task,interval,{onError})},[task,enabled,interval,onError]);
}
// Keep presentation and markup together so a running local manager only needs one asset update.
const consoleStyle = `
:root {
  --ceramic-canvas: #f3f2ee;
  --ceramic-sidebar: #f1f0ec;
  --ceramic-surface: #fafaf8;
  --ceramic-recess: #eae9e3;
  --ceramic-ink: #1a1a18;
  --ceramic-ink-2: #464540;
  --ceramic-quiet: #75736b;
  --ceramic-line: rgba(26, 26, 24, 0.085);
  --ceramic-accent: #1d1d21;
  --ceramic-accent-hover: #2d2d33;
  --ceramic-ok: #16845c;
  --ceramic-danger: #b83b42;
}
html, body {
  background: var(--ceramic-canvas);
  color: var(--ceramic-ink);
  color-scheme: light;
}
.aimcp {
  --ink: var(--ceramic-ink); --quiet: var(--ceramic-quiet); --line: var(--ceramic-line);
  --accent: var(--ceramic-accent); --accent-hover: var(--ceramic-accent-hover);
  --accent-foreground: #fafaf8; --muted: var(--ceramic-quiet);
  --separator: var(--ceramic-line); --surface: var(--ceramic-surface); --default: var(--ceramic-recess);
  color: var(--ceramic-ink);
  background: var(--ceramic-canvas);
  font-family: "Segoe UI", "Microsoft YaHei UI", "PingFang SC", sans-serif;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
.aimcp :is(pre, code, .font-mono), .modal__dialog :is(pre, code, .font-mono) {
  font-family: "Cascadia Mono", Consolas, "JetBrains Mono", monospace;
}

/* =====================================================================
 * @oyn/react Ceramic WebGPU surface elevations, pigments & active overrides
 * ===================================================================== */
[data-oyn-card] {
  --oyn-surface-color: #fafaf8;
  --oyn-elevation: 6px;
}
[data-oyn-recess] {
  --oyn-surface-color: transparent;
  --oyn-elevation: -8px;
}
[data-oyn-input]:focus-within {
  --oyn-elevation: -12px;
}
[data-oyn-control][data-oyn-button="primary"] {
  --oyn-surface-color: #1d1d21;
  --oyn-elevation: 8px;
}
[data-oyn-control][data-oyn-button="secondary"] {
  --oyn-surface-color: #fafaf8;
  --oyn-elevation: 8px;
}
[data-oyn-control][data-oyn-button="danger-soft"] {
  --oyn-surface-color: #fbf5f5;
  --oyn-elevation: 8px;
}
[data-oyn-control][data-oyn-button="ghost"] {
  --oyn-surface-color: transparent;
  --oyn-elevation: 0px;
}
[data-oyn-control][data-oyn-button="primary"]:not(:disabled):not([aria-disabled="true"]):is(:hover, :focus-visible, [data-hovered="true"]),
[data-oyn-control][data-oyn-button="secondary"]:not(:disabled):not([aria-disabled="true"]):is(:hover, :focus-visible, [data-hovered="true"]),
[data-oyn-control][data-oyn-button="danger-soft"]:not(:disabled):not([aria-disabled="true"]):is(:hover, :focus-visible, [data-hovered="true"]) {
  --oyn-elevation: 20px;
}
[data-oyn-control][data-oyn-button="primary"]:not(:disabled):not([aria-disabled="true"]):is(:active, [data-pressed="true"]),
[data-oyn-control][data-oyn-button="secondary"]:not(:disabled):not([aria-disabled="true"]):is(:active, [data-pressed="true"]),
[data-oyn-control][data-oyn-button="danger-soft"]:not(:disabled):not([aria-disabled="true"]):is(:active, [data-pressed="true"]) {
  --oyn-elevation: 2px;
}
[data-oyn-control][data-oyn-button="ghost"]:not(:disabled):not([aria-disabled="true"]):not([aria-current]):is(:hover, :focus-visible, [data-hovered="true"]) {
  --oyn-elevation: -6px;
}
[data-oyn-control][data-oyn-button="ghost"]:not(:disabled):not([aria-disabled="true"]):not([aria-current]):is(:active, [data-pressed="true"]) {
  --oyn-elevation: -12px;
}
[data-oyn-switch-track] {
  --oyn-surface-color: #e4e2da;
  --oyn-elevation: -8px;
}
.switch[data-selected="true"] [data-oyn-switch-track] {
  --oyn-surface-color: #1f1f24;
  --oyn-elevation: -8px;
}
[data-oyn-switch-thumb] {
  --oyn-surface-color: #ffffff;
  --oyn-elevation: 6px;
}
.switch:hover [data-oyn-switch-thumb] {
  --oyn-elevation: 10px;
}
.switch:active [data-oyn-switch-thumb] {
  --oyn-elevation: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-oyn-control], [data-oyn-recess], [data-oyn-switch-thumb] {
    transition: --oyn-elevation 100ms ease-out, color 100ms ease, background-color 100ms ease, border-color 100ms ease, box-shadow 100ms ease, transform 100ms cubic-bezier(.22, 1, .36, 1);
  }
  [data-oyn-control]:is(:active, [data-pressed="true"]),
  .switch:active [data-oyn-switch-thumb] {
    transition-duration: 40ms;
  }
}
/* When WebGPU Ceramic is active, clear CSS surface fills/borders/shadows */
[data-oyn-active] {
  background: transparent !important;
  border-color: transparent !important;
  box-shadow: none !important;
}
.aimcp .button[data-oyn-active]:hover,
.aimcp .button[data-oyn-active]:active,
.aimcp .button[data-oyn-active][data-pressed="true"],
.modal__dialog .button[data-oyn-active]:hover,
.modal__dialog .button[data-oyn-active]:active,
.modal__dialog .button[data-oyn-active][data-pressed="true"] {
  transform: none !important;
}

/* Tactile Ceramic Buttons (CSS fallback when WebGPU is unavailable) */
.aimcp .button, .modal__dialog .button {
  border-radius: 11px;
  font-size: 13.5px;
  font-weight: 500;
  letter-spacing: -0.01em;
}
.aimcp .button:not([data-oyn-active]):not(:disabled):is(:active, [data-pressed="true"]),
.modal__dialog .button:not([data-oyn-active]):not(:disabled):is(:active, [data-pressed="true"]) {
  transition-duration: 40ms;
  transform: translateY(1px) scale(0.99);
}
.aimcp .button--primary, .modal__dialog .button--primary {
  background: linear-gradient(180deg, #2e2e33 0%, #1a1a1e 100%);
  color: #fafaf8;
  border: 1px solid #141417;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.16),
    0 1px 2px rgba(0, 0, 0, 0.2),
    0 4px 10px -3px rgba(0, 0, 0, 0.22);
}
.aimcp .button--primary:not([data-oyn-active]):not(:disabled):hover,
.modal__dialog .button--primary:not([data-oyn-active]):not(:disabled):hover {
  background: linear-gradient(180deg, #37373d 0%, #222227 100%);
  transform: translateY(-1px);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.2),
    0 2px 4px rgba(0, 0, 0, 0.2),
    0 7px 14px -4px rgba(0, 0, 0, 0.24);
}
.aimcp .button--secondary, .modal__dialog .button--secondary {
  background: linear-gradient(180deg, #ffffff 0%, #f6f5f1 100%);
  color: #232320;
  border: 1px solid rgba(26, 26, 24, 0.1);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.96),
    0 1px 2px rgba(20, 20, 18, 0.055),
    0 3px 8px -3px rgba(20, 20, 18, 0.08);
}
.aimcp .button--secondary:not([data-oyn-active]):not(:disabled):hover,
.modal__dialog .button--secondary:not([data-oyn-active]):not(:disabled):hover {
  background: linear-gradient(180deg, #ffffff 0%, #faf9f6 100%);
  color: #141412;
  border-color: rgba(26, 26, 24, 0.14);
  transform: translateY(-1px);
  box-shadow:
    inset 0 1px 0 #ffffff,
    0 2px 4px rgba(20, 20, 18, 0.07),
    0 6px 14px -4px rgba(20, 20, 18, 0.1);
}
.aimcp .button--danger-soft, .modal__dialog .button--danger-soft {
  background: linear-gradient(180deg, #ffffff 0%, #f8f5f4 100%);
  color: var(--ceramic-danger);
  border: 1px solid rgba(184, 59, 66, 0.16);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.96),
    0 1px 2px rgba(20, 20, 18, 0.05),
    0 3px 8px -3px rgba(184, 59, 66, 0.09);
}
.aimcp .button--danger-soft:not([data-oyn-active]):not(:disabled):hover,
.modal__dialog .button--danger-soft:not([data-oyn-active]):not(:disabled):hover {
  background: linear-gradient(180deg, #fffafa 0%, #fdf2f2 100%);
  color: #9f2d34;
  border-color: rgba(184, 59, 66, 0.26);
  transform: translateY(-1px);
  box-shadow:
    inset 0 1px 0 #ffffff,
    0 2px 4px rgba(184, 59, 66, 0.09),
    0 6px 14px -4px rgba(184, 59, 66, 0.12);
}
.aimcp .button--ghost, .modal__dialog .button--ghost {
  background: transparent;
  color: #54534d;
  border: 1px solid transparent;
  box-shadow: none;
}
.aimcp .button--ghost:not([data-oyn-active]):not(:disabled):hover,
.modal__dialog .button--ghost:not([data-oyn-active]):not(:disabled):hover {
  background: rgba(26, 26, 24, 0.05);
  color: var(--ceramic-ink);
  box-shadow: inset 0 1px 2px rgba(20, 20, 18, 0.06);
}
.aimcp .button:disabled, .modal__dialog .button:disabled {
  opacity: 0.45;
  transform: none;
}

/* Borderless Ceramic Sidebar with Sliding Ceramic Pill Indicator */
.aimcp aside {
  width: 228px;
  padding: 26px 16px 20px;
  background: var(--ceramic-sidebar);
  border-right: 1px solid var(--ceramic-line);
}
.aimcp .brand {
  margin: 0 0 28px;
  padding: 2px 8px;
  display: flex;
  align-items: center;
  gap: 11px;
}
.aimcp .brand-title {
  font-size: 18px;
  line-height: 22px;
  font-weight: 680;
  letter-spacing: -0.03em;
  color: var(--ceramic-ink);
}
.aimcp .brand-sub {
  font-size: 11.5px;
  line-height: 16px;
  color: var(--ceramic-quiet);
  margin-top: 1px;
}
.aimcp .side-nav {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.aimcp .side-nav-indicator {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 42px;
  border-radius: 12px;
  background: linear-gradient(180deg, #ffffff 0%, #f8f7f3 100%);
  border: 1px solid rgba(26, 26, 24, 0.085);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.98),
    0 1px 2px rgba(20, 20, 18, 0.06),
    0 5px 12px -4px rgba(20, 20, 18, 0.09);
  transform: translateY(calc(var(--nav-index, 0) * 48px));
  transition: transform 220ms cubic-bezier(.22, 1, .36, 1), --oyn-elevation 100ms ease-out;
  pointer-events: none;
  z-index: 0;
}
.aimcp aside .side-nav-item {
  position: relative;
  z-index: 1;
  gap: 11px;
  padding-inline: 14px;
  height: 42px;
  border-radius: 12px;
  font-size: 14px;
  color: #5b5a53;
  background: transparent;
  border: 1px solid transparent;
  box-shadow: none;
}
.aimcp aside .side-nav-item:hover {
  transform: none;
}
.aimcp aside .side-nav-item:not([aria-current]):not([data-oyn-active]):hover {
  background: rgba(26, 26, 24, 0.045);
  box-shadow: inset 0 1px 2px rgba(20, 20, 18, 0.06);
  color: var(--ceramic-ink);
}
.aimcp aside .side-nav-item:not([aria-current]):hover {
  color: var(--ceramic-ink);
}
.aimcp aside .side-nav-item[aria-current] {
  color: var(--ceramic-ink);
  font-weight: 600;
  --oyn-elevation: 0px;
}
.aimcp aside .side-nav-item svg, .aimcp aside .exit svg {
  width: 17px;
  height: 17px;
  flex-shrink: 0;
}
.aimcp aside .exit {
  height: 40px;
  padding-inline: 14px;
  gap: 11px;
  border-radius: 11px;
  color: #5d5c55;
}
.aimcp aside .exit:not(:disabled):hover {
  color: var(--ceramic-danger);
}
.aimcp aside .exit:not([data-oyn-active]):not(:disabled):hover {
  background: rgba(184, 59, 66, 0.075);
  box-shadow: inset 0 1px 2px rgba(184, 59, 66, 0.08);
  transform: none;
}
.aimcp .mobile-nav {
  background: var(--ceramic-sidebar);
  border-bottom: 1px solid var(--ceramic-line);
}

/* Main Workspace & Typography */
.aimcp main {
  width: min(100%, 1068px);
  padding: 32px 44px 48px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;
}
.aimcp .page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 2px;
}
.aimcp .eyebrow {
  font-size: 12.5px;
  line-height: 18px;
  color: var(--ceramic-quiet);
  margin-bottom: 4px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.aimcp .eyebrow span {
  opacity: 0.45;
}
.aimcp h1 {
  font-size: 27px;
  line-height: 34px;
  font-weight: 680;
  letter-spacing: -0.03em;
  color: var(--ceramic-ink);
}
.aimcp .hint {
  font-size: 12.5px;
  color: var(--ceramic-quiet);
  line-height: 20px;
}
.aimcp .error-text {
  font-size: 13px;
  color: var(--ceramic-danger);
}
.aimcp .pill-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  color: var(--ceramic-quiet);
  background: var(--ceramic-recess);
  box-shadow: inset 0 1px 2px rgba(20, 20, 18, 0.07), 0 1px 0 rgba(255, 255, 255, 0.8);
}

/* Toast Banner */
.aimcp .toast-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 14px;
  font-size: 13.5px;
  background: linear-gradient(180deg, #ffffff 0%, #f9f8f5 100%);
  border: 1px solid rgba(26, 26, 24, 0.09);
  box-shadow: inset 0 1px 0 #ffffff, 0 2px 6px rgba(20, 20, 18, 0.05);
}
.aimcp .toast-banner[data-error="true"] {
  border-color: rgba(184, 59, 66, 0.24);
  color: #9e2f36;
  background: linear-gradient(180deg, #fffcfc 0%, #fbf3f3 100%);
}
.aimcp .toast-banner[data-error="false"] {
  border-color: rgba(22, 132, 92, 0.22);
  color: #136c4b;
}
.aimcp .toast-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--ceramic-ok);
  box-shadow: 0 0 0 3px rgba(22, 132, 92, 0.15);
}
.aimcp .toast-banner[data-error="true"] .toast-dot {
  background: var(--ceramic-danger);
  box-shadow: 0 0 0 3px rgba(184, 59, 66, 0.15);
}

/* Ceramic Elevated Card */
.aimcp .card {
  background: linear-gradient(180deg, #fdfdfc 0%, #f9f8f5 100%);
  border: 1px solid rgba(26, 26, 24, 0.075);
  border-radius: 18px;
  padding: 22px 24px;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.96),
    0 1px 2px rgba(20, 20, 18, 0.045),
    0 10px 26px -12px rgba(20, 20, 18, 0.09);
  gap: 0;
  min-width: 0;
}
.aimcp .card__title, .aimcp h2 {
  font-size: 16px;
  line-height: 24px;
  font-weight: 620;
  letter-spacing: -0.015em;
  color: var(--ceramic-ink);
}
.aimcp .panel-head, .aimcp .panel-label, .aimcp .ops, .aimcp .inline {
  display: flex;
  align-items: center;
  gap: 9px;
}
.aimcp .panel-head {
  flex-direction: row;
  justify-content: space-between;
  min-height: 26px;
  flex-wrap: wrap;
}
.aimcp .panel-label svg, .aimcp .inline > svg {
  color: #3a3934;
}
.aimcp .panel-body {
  margin-top: 16px;
  min-width: 0;
}

/* Carved Recess Wells & Ceramic Input Wrapper */
.aimcp .recess-well, .modal__dialog .recess-well {
  background: var(--ceramic-recess);
  border: 1px solid rgba(26, 26, 24, 0.065);
  border-radius: 11px;
  box-shadow:
    inset 0 1.5px 3px rgba(20, 20, 18, 0.085),
    0 1px 0 rgba(255, 255, 255, 0.85);
}
.aimcp .ceramic-input-wrap {
  display: flex;
  align-items: center;
  width: 100%;
  min-width: 0;
  border-radius: 11px;
  background: var(--ceramic-recess);
  border: 1px solid rgba(26, 26, 24, 0.075);
  box-shadow:
    inset 0 1.5px 3px rgba(20, 20, 18, 0.085),
    0 1px 0 rgba(255, 255, 255, 0.85);
}
.aimcp .ceramic-input-wrap:focus-within:not([data-oyn-active]) {
  background: #f1f0eb;
  border-color: rgba(26, 26, 24, 0.28);
  box-shadow:
    inset 0 1px 2px rgba(20, 20, 18, 0.06),
    0 0 0 3px rgba(26, 26, 24, 0.07);
}
.aimcp .ceramic-input-wrap:focus-within[data-oyn-active] {
  outline: 2px solid rgba(26, 26, 24, 0.28);
  outline-offset: 2px;
}
.aimcp .ceramic-input-wrap .input {
  width: 100%;
  min-width: 0;
  background: transparent !important;
  border: 0 !important;
  box-shadow: none !important;
  outline: none !important;
  border-radius: inherit;
  color: var(--ceramic-ink);
  font-size: 13.5px;
}
.aimcp .ceramic-input-wrap .input::placeholder {
  color: #939188;
}

/* Status Dot */
.aimcp .status {
  display: inline-flex;
  gap: 7px;
  align-items: center;
  color: var(--ceramic-quiet);
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
}
.aimcp .status::before {
  content: "";
  width: 8px;
  height: 8px;
  background: #b0aea5;
  border-radius: 50%;
  flex-shrink: 0;
}
.aimcp .status[data-ready=true] {
  color: var(--ceramic-ok);
}
.aimcp .status[data-ready=true]::before {
  background: #18986b;
  box-shadow: 0 0 0 3px rgba(24, 152, 107, 0.16);
}

/* Overview: Endpoint Card + Side-by-Side Service Cards */
.aimcp .endpoint-card {
  display: grid;
  gap: 16px;
  padding: 22px 24px;
}
.aimcp .endpoint-row {
  display: flex;
  align-items: center;
  gap: 14px;
}
.aimcp .endpoint-row .address-field {
  flex: 1;
  min-width: 0;
}
.aimcp .endpoint-row input {
  width: 100%;
  height: 44px;
  padding: 0 15px;
  font-size: 15px;
  font-weight: 500;
  color: var(--ceramic-ink);
  text-overflow: ellipsis;
}
.aimcp .endpoint-row button {
  height: 44px;
  padding: 0 20px;
  flex-shrink: 0;
}
.aimcp .service-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}
.aimcp .service-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.aimcp .service-well {
  padding: 12px 15px;
  font-size: 14px;
  line-height: 22px;
  color: #242420;
  overflow-wrap: anywhere;
}
.aimcp .service-meta {
  display: grid;
  gap: 5px;
  font-size: 13px;
  color: var(--ceramic-quiet);
  line-height: 20px;
}
.aimcp .service-meta strong {
  color: var(--ceramic-ink-2);
  font-weight: 500;
}
.aimcp .service-actions {
  margin-top: auto;
  padding-top: 2px;
}
.aimcp .ceramic-btn-group {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0;
  width: 100%;
}
.aimcp .ceramic-btn-group.single {
  grid-template-columns: minmax(0, 1fr);
}
.aimcp .ceramic-btn-group > .button {
  height: 40px;
  width: 100%;
  position: relative;
}
.aimcp .ceramic-btn-group > .button:is(:hover, :focus-visible, [data-hovered="true"]) {
  z-index: 2;
}
.aimcp .ceramic-btn-group > .button:not(:only-child):first-child {
  --oyn-ceramic-join-end: 1;
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}
.aimcp .ceramic-btn-group > .button:not(:only-child):last-child {
  --oyn-ceramic-join-start: 1;
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}
.aimcp .ceramic-btn-group > .button:not([data-oyn-active]):not(:only-child):last-child {
  margin-left: -1px;
}

/* Overview: Quick Environment Strip */
.aimcp .quick-strip-card {
  padding: 16px 18px;
}
.aimcp .quick-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  width: 100%;
}
.aimcp .quick-tile {
  appearance: none;
  -webkit-appearance: none;
  display: grid;
  grid-template-rows: auto auto auto;
  gap: 4px;
  padding: 12px 14px;
  width: 100%;
  min-width: 0;
  text-align: left;
  font: inherit;
  cursor: pointer;
  color: inherit;
  transition: --oyn-elevation 100ms ease-out, background-color 120ms ease, border-color 120ms ease;
}
.aimcp .quick-tile:hover {
  --oyn-elevation: -11px;
}
.aimcp .quick-tile:not([data-oyn-active]):hover {
  background: #e4e2da;
  border-color: rgba(26, 26, 24, 0.13);
}
.aimcp .quick-tile-top {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 12px;
  font-weight: 500;
  color: var(--ceramic-quiet);
}
.aimcp .quick-tile-top svg {
  flex-shrink: 0;
}
.aimcp .quick-arrow {
  margin-left: auto;
  opacity: 0.45;
  transition: transform 140ms ease, opacity 140ms ease;
}
.aimcp .quick-tile:hover .quick-arrow {
  opacity: 0.9;
  transform: translate(1.5px, -1.5px);
}
.aimcp .quick-tile strong {
  display: block;
  font-size: 15px;
  line-height: 22px;
  font-weight: 630;
  color: var(--ceramic-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.aimcp .quick-tile .hint {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Monitor: Telemetry & Carved Metric Tiles */
.aimcp .telemetry {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  gap: 20px;
}
.aimcp .gpu + .gpu {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--ceramic-line);
}
.aimcp .gpu-name {
  font-size: 13px;
  color: var(--ceramic-ink-2);
  font-weight: 500;
  margin-bottom: 12px;
}
.aimcp .metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.aimcp .metric-tile {
  padding: 11px 14px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-width: 0;
}
.aimcp .metric-tile.wide {
  grid-column: 1 / -1;
}
.aimcp .metric-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.aimcp .metric-pct {
  font-size: 12px;
  font-weight: 600;
  color: var(--ceramic-ink-2);
}
.aimcp .metric-tile strong {
  display: block;
  margin-top: 3px;
  font-size: 18px;
  font-weight: 650;
  line-height: 25px;
  letter-spacing: -0.02em;
  color: var(--ceramic-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.aimcp .metric-tile small {
  font-size: 12.5px;
  color: var(--ceramic-quiet);
  font-weight: 450;
}
.aimcp .meter {
  height: 5px;
  margin-top: 9px;
  background: rgba(26, 26, 24, 0.1);
  border-radius: 999px;
  overflow: hidden;
  box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.08);
}
.aimcp .meter span {
  display: block;
  height: 5px;
  background: #242429;
  border-radius: inherit;
  transition: width 260ms ease;
}
.aimcp .metric-tile.wide .meter span {
  background: #17865e;
}
.aimcp .processes-well {
  padding: 4px 14px;
  overflow: auto;
  max-height: 196px;
}
.aimcp .process {
  padding: 8px 0;
}
.aimcp .process + .process {
  border-top: 1px solid rgba(26, 26, 24, 0.075);
}
.aimcp .process p {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  font-weight: 550;
  color: var(--ceramic-ink);
}
.aimcp .process code {
  display: block;
  font-size: 12px;
  line-height: 17px;
  color: var(--ceramic-quiet);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 2px;
}

/* Monitor: Ceramic Recessed Tabs, Tactile Switches & Obsidian Console */
.aimcp .logbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}
.aimcp .logbar .tabs {
  min-width: 296px;
  width: auto;
}
.aimcp .logbar .tabs__list-container {
  background: transparent;
  border-radius: 12px;
  overflow: visible;
}
.aimcp .logbar [role=tablist] {
  background: var(--ceramic-recess);
  border: 1px solid rgba(26, 26, 24, 0.07);
  border-radius: 12px;
  box-shadow:
    inset 0 1.5px 3px rgba(20, 20, 18, 0.085),
    0 1px 0 rgba(255, 255, 255, 0.85);
  padding: 4px;
  gap: 2px;
}
.aimcp .logbar [role=tab] {
  font-size: 13px;
  font-weight: 500;
  color: var(--ceramic-quiet);
  padding-inline: 14px;
  height: 32px;
  border-radius: 9px;
}
.aimcp .logbar [role=tab]:hover:not([aria-selected=true]) {
  color: var(--ceramic-ink);
}
.aimcp .logbar [aria-selected=true] {
  color: var(--ceramic-ink);
  font-weight: 600;
}
.aimcp .logbar .tabs__indicator {
  border-radius: 9px;
  background: linear-gradient(180deg, #ffffff 0%, #f8f7f3 100%);
  border: 1px solid rgba(26, 26, 24, 0.08);
  box-shadow:
    inset 0 1px 0 #ffffff,
    0 1px 2px rgba(20, 20, 18, 0.08),
    0 3px 8px -3px rgba(20, 20, 18, 0.1);
}
.aimcp .switch {
  --switch-control-bg: #dad8d0;
  --switch-control-bg-hover: #cfcdc4;
  --switch-control-bg-checked: #1e1e22;
  --switch-control-bg-checked-hover: #2d2d33;
}
.aimcp .switch__control {
  overflow: visible;
  box-shadow:
    inset 0 1.5px 3px rgba(0, 0, 0, 0.14),
    0 1px 0 rgba(255, 255, 255, 0.85);
}
.aimcp .switch__thumb {
  background: linear-gradient(180deg, #ffffff 0%, #f5f4f0 100%);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.24), inset 0 1px 0 #ffffff;
}
.aimcp .logbar .switch {
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
.aimcp .logbar .label {
  font-size: 13px;
  font-weight: 500;
  color: var(--ceramic-ink-2);
}
.aimcp .log-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
}
.aimcp .log-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.aimcp .project-log-bar {
  margin-top: 12px;
  display: grid;
  grid-template-columns: 76px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
}
.aimcp .project-log-bar .label {
  font-size: 13px;
  font-weight: 550;
  color: var(--ceramic-ink-2);
}
.aimcp .console {
  margin-top: 14px;
  padding: 16px 20px;
  border-radius: 13px;
  font-size: 13.5px;
  font-weight: 400;
  line-height: 23px;
  color: #e4e4e0;
  background: #17171a;
  border: 1px solid rgba(0, 0, 0, 0.28);
  box-shadow:
    inset 0 2px 6px rgba(0, 0, 0, 0.45),
    0 1px 0 rgba(255, 255, 255, 0.9);
  height: clamp(280px, calc(100vh - 455px), 560px);
  overflow: auto;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  color-scheme: dark;
  transition: height 180ms cubic-bezier(.22, 1, .36, 1);
}
.aimcp .console.expanded {
  height: min(76vh, 840px);
}

/* Config: Tunnel, Directories, Tools, Terminal */
.aimcp .fields {
  display: grid;
  gap: 14px;
}
.aimcp .field-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
}
.aimcp .field-row .setting-field {
  display: grid;
  grid-template-columns: 112px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
}
.aimcp .field-row .label {
  font-size: 13px;
  font-weight: 550;
  color: var(--ceramic-ink-2);
}
.aimcp .field-row button {
  min-width: 136px;
  height: 40px;
}
.aimcp .fields .hint {
  margin-left: 124px;
}
.aimcp .directory-form {
  display: grid;
  gap: 14px;
}
.aimcp .directory-paths {
  max-height: 224px;
  padding: 4px;
  margin: -4px;
  overflow: auto;
  display: grid;
  gap: 10px;
}
.aimcp .directory-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 4px;
}
.aimcp .terminal {
  padding-block: 17px;
}
.aimcp .terminal summary {
  font-size: 14.5px;
  font-weight: 600;
  color: var(--ceramic-ink);
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.aimcp .terminal summary::after {
  content: "展开";
  font-size: 12px;
  font-weight: 500;
  color: var(--ceramic-quiet);
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--ceramic-recess);
}
.aimcp .terminal details[open] summary::after {
  content: "收起";
}
.aimcp .terminal-body {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--ceramic-line);
  display: grid;
  gap: 12px;
  font-size: 13.5px;
}
.aimcp .terminal-code {
  padding: 12px 14px;
  font-size: 12.5px;
  line-height: 22px;
  color: var(--ceramic-ink-2);
  word-break: break-word;
}

/* Tool Panel (Unified Ceramic) */
.aimcp .tool-readonly-well {
  padding: 8px 14px;
  max-height: 268px;
  overflow: auto;
}
.aimcp .tool-readonly-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 24px;
}
.aimcp .tool-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 2px;
  border-bottom: 1px solid rgba(26, 26, 24, 0.065);
  min-width: 0;
}
.aimcp .tool-row code {
  font-size: 12.5px;
  color: var(--ceramic-ink);
  font-weight: 550;
  overflow-wrap: anywhere;
}
.aimcp .tool-row .hint {
  font-size: 12px;
  text-align: right;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 48%;
}
.aimcp .tool-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.aimcp .tool-search {
  display: flex;
  flex: 1 1 200px;
  align-items: center;
  position: relative;
}
.aimcp .tool-search-icon {
  position: absolute;
  left: 12px;
  color: var(--ceramic-quiet);
  z-index: 2;
  pointer-events: none;
}
.aimcp .tool-search-input {
  padding-left: 36px;
  width: 100%;
  height: 36px;
}
.aimcp .ceramic-select-wrap {
  display: inline-flex;
  align-items: center;
  height: 36px;
  border-radius: 11px;
  background: linear-gradient(180deg, #ffffff 0%, #f6f5f1 100%);
  border: 1px solid rgba(26, 26, 24, 0.1);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.96),
    0 1px 2px rgba(20, 20, 18, 0.055);
}
.aimcp .ceramic-select-field {
  height: 100%;
  padding: 0 12px;
  font-size: 13px;
  font-weight: 500;
  color: var(--ceramic-ink);
  background: transparent;
  border: 0;
  outline: none;
  cursor: pointer;
}
.aimcp .tool-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 10px;
  align-items: baseline;
  font-size: 12px;
  color: var(--ceramic-quiet);
}
.aimcp .tool-list-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  column-gap: 32px;
  margin-top: 14px;
  max-height: max(280px, calc(100vh - 250px));
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-right: 6px;
}
.aimcp .tool-group {
  margin-bottom: 16px;
}
.aimcp .tool-group-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--ceramic-quiet);
  padding: 6px 2px 8px;
  letter-spacing: 0.01em;
}
.aimcp .tool-group-box {
  padding: 2px 14px;
  border-radius: 13px;
}
.aimcp .tool-switch {
  display: flex;
  width: 100%;
  min-width: 0;
}
.aimcp .tool-switch + .tool-switch {
  border-top: 1px solid rgba(26, 26, 24, 0.07);
}
.aimcp .tool-switch-content {
  width: 100%;
  min-height: 46px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.aimcp .tool-switch-meta {
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: 2px 10px;
  flex-wrap: wrap;
}
.aimcp .tool-switch-title {
  font-size: 13.5px;
  font-weight: 550;
  color: var(--ceramic-ink);
}
.aimcp .tool-switch-id {
  font-size: 12px;
  color: var(--ceramic-quiet);
  overflow-wrap: anywhere;
}
.aimcp .tool-empty {
  padding: 36px 0;
  text-align: center;
  display: grid;
  justify-items: center;
  gap: 10px;
}

/* Guide Page */
.aimcp .steps {
  padding: 6px 26px;
}
.aimcp .step {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr);
  gap: 16px;
  padding: 22px 0;
}
.aimcp .step + .step {
  border-top: 1px solid var(--ceramic-line);
}
.aimcp .step-num {
  display: grid;
  place-items: center;
  font-size: 12.5px;
  font-weight: 650;
  color: var(--ceramic-ink-2);
  width: 32px;
  height: 32px;
  border-radius: 10px;
}
.aimcp .step h2 {
  line-height: 30px;
  margin-bottom: 6px;
}
.aimcp .step p {
  line-height: 25px;
  color: var(--ceramic-ink-2);
}
.aimcp .step code {
  background: var(--ceramic-recess);
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 12.5px;
  color: var(--ceramic-ink);
  box-shadow: inset 0 1px 1.5px rgba(20, 20, 18, 0.08);
  overflow-wrap: anywhere;
}
.aimcp .step a, .aimcp .step button {
  color: var(--ceramic-ink);
  font-weight: 550;
  text-decoration: underline;
  text-decoration-color: rgba(26, 26, 24, 0.32);
  text-underline-offset: 4px;
  font-size: inherit;
  cursor: pointer;
}
.aimcp .step a:hover, .aimcp .step button:hover {
  text-decoration-color: var(--ceramic-ink);
}

/* Portal Modals (Ceramic Porcelain Dialog) */
.modal__backdrop {
  background: rgba(24, 24, 21, 0.32);
  backdrop-filter: blur(4px);
}
.modal__dialog {
  background: linear-gradient(180deg, #fdfdfc 0%, #f8f7f3 100%);
  border: 1px solid rgba(26, 26, 24, 0.1);
  border-radius: 20px;
  box-shadow:
    inset 0 1px 0 #ffffff,
    0 14px 40px -10px rgba(20, 20, 18, 0.24);
  color: var(--ceramic-ink);
}
.modal__heading {
  font-size: 16.5px;
  font-weight: 650;
  color: var(--ceramic-ink);
}
.tool-more-body {
  display: grid;
  gap: 16px;
  padding-bottom: 8px;
  font-size: 13.5px;
}
.tool-more-box {
  display: grid;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 12px;
}
.tool-more-code pre {
  padding: 12px;
  border-radius: 10px;
  background: #17171a;
  color: #e4e4e0;
  max-height: 220px;
  overflow: auto;
}

@media (max-width: 1100px) {
  .aimcp main { padding: 26px 26px 34px; }
  .aimcp .metrics { gap: 8px; }
  .aimcp .telemetry { grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); }
}
@media (max-width: 860px) {
  .aimcp .service-grid,
  .aimcp .quick-strip,
  .aimcp .telemetry,
  .aimcp .tool-readonly-grid,
  .aimcp .field-row .setting-field,
  .aimcp .project-log-bar { grid-template-columns: minmax(0, 1fr); }
  .aimcp .fields .hint { margin-left: 0; }
  .aimcp .field-row { align-items: end; }
  .aimcp .endpoint-row { flex-direction: column; align-items: stretch; }
}
@media (max-width: 540px) {
  .aimcp main { padding: 20px 14px 28px; }
  .aimcp .card { padding: 16px; }
  .aimcp .field-row, .aimcp .metrics { grid-template-columns: minmax(0, 1fr); }
  .aimcp .logbar .tabs { min-width: 0; }
}
`;
function Panel({title,icon:Icon,children,action}) {
  return <CeramicCard>
    <Card.Header className="panel-head">
      <div className="panel-label">{Icon&&<Icon size={18}/>}<Card.Title>{title}</Card.Title></div>
      {action}
    </Card.Header>
    <Card.Content className="panel-body">{children}</Card.Content>
  </CeramicCard>;
}
function Status({ready,children}) {
  return <span className="status" data-ready={!!ready}>{children}</span>;
}
function ServiceCard({title,icon:Icon,status,well,meta,singleAction=false,children}) {
  return <CeramicCard className="service-card">
    <div className="panel-head">
      <div className="panel-label">{Icon&&<Icon size={18}/>}<h2>{title}</h2></div>
      {status}
    </div>
    <CeramicRecess className="service-well font-mono">{well}</CeramicRecess>
    {meta&&<div className="service-meta">{meta}</div>}
    <div className="service-actions">
      <CeramicButtonGroup single={singleAction} aria-label={`${title}操作`}>{children}</CeramicButtonGroup>
    </div>
  </CeramicCard>;
}
function Metric({name,value,total,unit,meter=false,wide=false}) {
  const number=Number(value), max=Number(total);
  const valid=value!=null&&String(value).trim()!==''&&Number.isFinite(number);
  const ratio=valid&&Number.isFinite(max)&&max>0&&number>=0?number/max:null;
  const pct=ratio!==null?Math.round(Math.min(100,100*ratio)):null;
  return <CeramicRecess className={`metric-tile${wide?' wide':''}`}>
    <div>
      <div className="metric-head">
        <p className="hint">{name}</p>
        {wide&&pct!==null&&<span className="metric-pct">{pct}%</span>}
      </div>
      <strong>{valid?value:'—'} <small>{name==='显存'&&<>/ {max>0?total:'—'} </>}{unit}</small></strong>
    </div>
    {meter&&ratio!==null&&<div className="meter" aria-hidden="true"><span style={{width:Math.min(100,100*ratio)+'%'}}/></div>}
  </CeramicRecess>;
}
function Gpu({gpu:g}) {
  return <section className="gpu">
    <p className="gpu-name">{g.name}</p>
    <div className="metrics">
      <Metric name="利用率" meter value={g.utilization} total={100} unit="%"/>
      <Metric name="温度" value={g.temperature} unit="°C"/>
      <Metric name="显存" meter wide value={g.memoryUsed} total={g.memoryTotal} unit="MiB"/>
    </div>
  </section>;
}
function BrandMark() {
  return <svg viewBox="0 0 64 64" fill="none" className="h-9 w-9 shrink-0" aria-hidden="true">
    <rect x="4" y="4" width="56" height="56" rx="16" fill="#1d1d21"/>
    <path d="M21 32h22M32 21v22M23.5 23.5l17 17" stroke="#fafaf8" strokeWidth="3" strokeLinecap="round" strokeOpacity=".42"/>
    <circle cx="32" cy="32" r="5.4" fill="#fafaf8"/>
    <circle cx="20" cy="32" r="3.8" fill="#fafaf8"/>
    <circle cx="44" cy="32" r="3.8" fill="#fafaf8"/>
    <circle cx="32" cy="20" r="3.8" fill="#fafaf8"/>
    <circle cx="32" cy="44" r="3.8" fill="#fafaf8"/>
  </svg>;
}
function ErrorText({text}) {return text?<p role="alert" className="error-text">{text}</p>:null}

function ManagerApp({initialView='overview'}) {
  const [view,setView]=useState(initialView), [state,setState]=useState(null), [statusError,setStatusError]=useState('');
  const [cfg,setCfg]=useState(null), [dirs,setDirs]=useState([]), [configError,setConfigError]=useState('');
  const [tunnelUrl,setTunnelUrl]=useState(''), [ngrokToken,setNgrokToken]=useState(''), [ngrokState,setNgrokState]=useState({installed:null,authed:false});
  const [busy,setBusy]=useState(''), [message,setMessage]=useState(null), [confirm,setConfirm]=useState(null), [exited,setExited]=useState(false);
  const [tools,setTools]=useState(null), [toolError,setToolError]=useState('');
  const [gpus,setGpus]=useState(null), [gpuNotice,setGpuNotice]=useState(''), [gpuError,setGpuError]=useState('');
  const [logPath,setLogPath]=useState(()=>typeof localStorage==='undefined'?'':localStorage.getItem('mcp-log-path')||'');
  const [settledPath,setSettledPath]=useState(logPath), [logMode,setLogMode]=useState('gateway');
  const [logText,setLogText]=useState(''), [logError,setLogError]=useState('');
  const [autoLogs,setAutoLogs]=useState(true), [follow,setFollow]=useState(true), [logExpanded,setLogExpanded]=useState(false);
  const lock=useRef(false), logBox=useRef(null), toolGuard=useRef(false);
  const directoryList=useRef(null);
  function addDirectory(){
    setDirs(previous=>[...previous,'']);
    requestAnimationFrame(()=>directoryList.current?.lastElementChild?.querySelector('input')?.focus());
  }
  function goTo(id){if(id!==view&&(!toolGuard.current||window.confirm("放弃未保存的工具设置？"))){setView(id);window.scrollTo(0,0)}}
  const notify=(text,error=false)=>setMessage({text,error});
  async function run(key,task) {
    if(lock.current)return;lock.current=true;setBusy(key);
    try{await task()}catch(e){notify(e.message,true)}finally{lock.current=false;setBusy('')}
  }
  const refresh=useCallback(async(signal)=>{
    const s=await api('status',undefined,signal);
    if(!signal?.aborted){setState(s);setStatusError('')}
  },[]);
  const statusFailed=useCallback(e=>setStatusError(e.message),[]);
  useAuto(refresh,!exited,5000,statusFailed);

  // Read configuration once so background refreshes never replace unsaved edits.
  useEffect(()=>{
    const controller=new AbortController();
    api('tunnel-config',undefined,controller.signal).then(c=>{if(!controller.signal.aborted){setTunnelUrl(c.tunnelUrl||'');setNgrokState({installed:c.ngrokInstalled??null,authed:!!c.ngrokAuthed})}}).catch(e=>{if(!controller.signal.aborted)setConfigError(e.message)});
    api('config',undefined,controller.signal).then(c=>{if(!controller.signal.aborted){setCfg(c);setDirs(c.directories)}}).catch(e=>{if(!controller.signal.aborted)setConfigError(e.message)});
    return()=>controller.abort();
  },[]);
  const gpuTask=useCallback(async(signal)=>{
    const g=await api('gpu',undefined,signal);
    if(!signal.aborted){setGpus(gpuMetrics(g));setGpuNotice(g?.message||'');setGpuError('')}
  },[]);
  const gpuFailed=useCallback(e=>setGpuError(e.message),[]);
  useAuto(gpuTask,!exited&&view==='monitor',5000,gpuFailed);

  const pid=state?.pid;
  const toolTask=useCallback(async(signal)=>{
    const t=await api('probe',{},signal);
    if(!signal.aborted){setTools(t);setToolError('')}
  },[]);
  const toolsFailed=useCallback(e=>setToolError(e.message),[]);
  // A changed gateway PID invalidates the tool list and triggers a fresh request.
  useEffect(()=>{setTools(null);setToolError('')},[pid]);
  const toolTaskForService=useCallback(signal=>toolTask(signal),[toolTask,pid]);
  useAuto(toolTaskForService,!exited&&view==='config'&&!!pid,60000,toolsFailed);

  useEffect(()=>{
    const timer=setTimeout(()=>{
      setSettledPath(logPath.trim());
      try{localStorage.setItem('mcp-log-path',logPath.trim())}catch{}
    },600);
    return()=>clearTimeout(timer);
  },[logPath]);
  useEffect(()=>{setLogText('');setLogError('')},[settledPath,logMode]);
  const logTask=useCallback(async(signal)=>{
    const r=logMode==='project'?await api('project-log',{path:settledPath},signal):await api(logMode==='tunnel'?'tunnel-log':'gateway-log',undefined,signal);
    if(!signal.aborted){setLogText(r.text||'文件为空');setLogError('')}
  },[logMode,settledPath]);
  const logFailed=useCallback(e=>setLogError(e.message),[]);
  useAuto(logTask,!exited&&view==='monitor'&&autoLogs&&(logMode!=='project'||!!settledPath),5000,logFailed);
  useEffect(()=>{if(follow&&logBox.current)logBox.current.scrollTop=logBox.current.scrollHeight},[logText,follow,view]);
  useEffect(()=>{
    if(!message||message.error)return;
    const timer=setTimeout(()=>setMessage(null),5000);return()=>clearTimeout(timer);
  },[message]);
  async function service(action,target='mcp'){await api(target==='tunnel'?'tunnel/'+action:action,{});notify(action==='start'?'已启动':action==='stop'?'已停止':'已重启');await refresh()}
  async function shutdownManager() {
    const r = await api('shutdown', { stopServices: true });
    setExited(true);
    setStatusError('');
    notify(r.message);
    try { window.close(); } catch {}
  }
  const activeIndex=Math.max(0,pages.findIndex(p=>p[0]===view));
  const current=pages[activeIndex]||pages[0], online=!!pid, publicUrl=state?.tunnel?.url;
  const mcpNeedsDeps=state?.mcpDepsReady===false&&!online;
  return <div className="aimcp min-h-screen lg:flex">
    <style>{consoleStyle}</style>
    <aside className="sticky top-0 hidden h-screen shrink-0 flex-col lg:flex">
      <div className="brand">
        <BrandMark/>
        <div>
          <div className="brand-title">AiMcp</div>
          <div className="brand-sub">本地 MCP 管理台</div>
        </div>
      </div>
      <nav className="side-nav" aria-label="主导航">
        <CeramicNavIndicator index={activeIndex}/>
        {pages.map(([id,title,Icon])=><CeramicButton key={id} variant="ghost" fullWidth className="side-nav-item justify-start" onPress={()=>goTo(id)} aria-current={view===id?'page':undefined}><Icon size={17}/>{title}</CeramicButton>)}
      </nav>
      <div className="mt-auto border-t border-separator pt-4">
        <CeramicButton variant="ghost" fullWidth className="justify-start exit" isDisabled={!!busy||exited} onPress={()=>setConfirm('shutdown')}><LogOut size={17}/>退出管理台</CeramicButton>
      </div>
    </aside>
    <div className="min-w-0 flex-1">
      <nav className="mobile-nav flex gap-2 overflow-x-auto px-4 py-3.5 lg:hidden" aria-label="移动导航">{pages.map(([id,title])=><CeramicButton key={id} size="sm" variant={view===id?'secondary':'ghost'} onPress={()=>goTo(id)}>{title}</CeramicButton>)}<CeramicButton size="sm" variant="ghost" className="ml-auto" style={{color:'var(--ceramic-danger)'}} isDisabled={!!busy||exited} onPress={()=>setConfirm('shutdown')}>退出</CeramicButton></nav>
      <main>
        <header className="page-head">
          <div>
            <div className="eyebrow">管理台<span>/</span>{current[1]}</div>
            <h1>{current[1]}</h1>
          </div>
          {view==='monitor'&&<span className="pill-badge">显卡与进程每 5 秒更新</span>}
        </header>
        {message&&<div role="status" className="toast-banner" data-error={!!message.error}><span className="toast-dot" aria-hidden="true"/><p className="min-w-0 flex-1 whitespace-pre-wrap break-words leading-6">{message.text}</p><CeramicButton isIconOnly variant="ghost" size="sm" aria-label="关闭提示" onPress={()=>setMessage(null)}><X size={15}/></CeramicButton></div>}
        <ErrorText text={statusError}/>
        {view==='guide'&&<Guide goTo={goTo}/>}
        {view==='overview'&&<>
          <CeramicCard className="endpoint-card">
            <div className="panel-head">
              <div className="panel-label"><Link2 size={18}/><h2>公网 MCP 地址</h2></div>
              <Status ready={!!publicUrl&&!statusError}>{statusError?'状态未知':state?(publicUrl?'已连接':state.tunnelPid?'连接中':'未连接'):'连接中'}</Status>
            </div>
            <div className="endpoint-row">
              <TextField className="address-field" aria-label="公网 MCP 地址" isReadOnly value={publicUrl||''}>
                <CeramicInput className="font-mono" placeholder="启动服务与隧道后显示公网连接地址" title={publicUrl||''}/>
              </TextField>
              <CeramicButton variant="primary" aria-label="复制连接地址" isDisabled={!publicUrl} onPress={()=>run('copy',async()=>{await navigator.clipboard.writeText(publicUrl);notify('已复制')})}>
                <Copy size={15}/><span>复制地址</span>
              </CeramicButton>
            </div>
          </CeramicCard>
          <div className="service-grid">
            <ServiceCard title="MCP 服务" icon={Server} singleAction={mcpNeedsDeps}
              status={<Status ready={state&&!statusError&&online}>{statusError?'状态未知':state?(online?'运行中':state.mcpDepsReady===false?'缺少依赖':'已停止'):'连接中'}</Status>}
              well={online?`PID ${pid} · 端口 3001`:state?.mcpDepsReady===false?`缺少：${state.missingMcpDeps.join('、')}`:'端口 3001'}
              meta={<>
                <p>监听地址：<strong>127.0.0.1:3001</strong></p>
                <p>服务状态：<strong>{statusError?'状态未知':state?(online?'活跃运行中':state.mcpDepsReady===false?'待安装运行依赖':'等待启动'):'正在检测…'}</strong></p>
              </>}>
              {mcpNeedsDeps?<CeramicButton variant="primary" isDisabled={!!busy||!!statusError} onPress={()=>run('mcp-deps',async()=>{const r=await api('mcp-deps-install',{},undefined,180000);notify(r.message);await refresh()})}>{busy==='mcp-deps'?<Spinner size="sm"/>:<Download size={15}/>}<span>{busy==='mcp-deps'?'安装中…':'一键安装依赖'}</span></CeramicButton>:<>
                <CeramicButton variant={online?'danger-soft':'primary'} isDisabled={!!busy||!state||!!statusError} onPress={()=>online?setConfirm('stop'):run('start',()=>service('start'))}>{busy==='start'||busy==='stop'?<Spinner size="sm"/>:online?<Square size={14}/>:<Play size={14}/>}<span>{online?'停止':'启动'}</span></CeramicButton>
                <CeramicButton variant="secondary" isDisabled={!!busy||!online||!!statusError} onPress={()=>setConfirm('restart')}>{busy==='restart'?<Spinner size="sm"/>:<RotateCw size={14}/>}<span>重启</span></CeramicButton>
              </>}
            </ServiceCard>
            <ServiceCard title="隧道" icon={Globe}
              status={<Status ready={publicUrl&&!statusError}>{statusError?'状态未知':state?(publicUrl?'已连接':state.tunnelPid?'连接中':'已停止'):'连接中'}</Status>}
              well={state?.tunnel?.upstream||'本机端口 3001'}
              meta={<>
                <p>转发协议：<strong>ngrok → /mcp</strong></p>
                <p>隧道进程：<strong>{state?.tunnelPid?`PID ${state.tunnelPid}`:'未运行'}</strong></p>
              </>}>
              <CeramicButton variant={state?.tunnelPid?'danger-soft':'primary'} isDisabled={!!busy||!state||!!statusError} aria-label={state?.tunnelPid?'停止隧道':'启动隧道'} onPress={()=>state?.tunnelPid?setConfirm('tunnel-stop'):run('tunnel-start',()=>service('start','tunnel'))}>{busy==='tunnel-start'||busy==='tunnel-stop'?<Spinner size="sm"/>:state?.tunnelPid?<Square size={14}/>:<Play size={14}/>}<span>{state?.tunnelPid?'停止':'启动'}</span></CeramicButton>
              <CeramicButton variant="secondary" aria-label="重启隧道" isDisabled={!!busy||!state?.tunnelPid||!!statusError} onPress={()=>setConfirm('tunnel-restart')}>{busy==='tunnel-restart'?<Spinner size="sm"/>:<RotateCw size={14}/>}<span>重启</span></CeramicButton>
            </ServiceCard>
          </div>
          <CeramicCard className="quick-strip-card" aria-label="环境速览">
            <div className="quick-strip">
              <CeramicRecess as="button" type="button" className="quick-tile" onClick={()=>goTo('config')}>
                <div className="quick-tile-top"><Folder size={14}/><span>授权目录</span><ArrowUpRight size={14} className="quick-arrow"/></div>
                <strong>{cfg?`${cfg.directories.length} 个目录`:'读取中…'}</strong>
                <p className="hint" title={cfg?.directories?.join('\n')||''}>{cfg?.directories?.[0]||'暂未配置目录'}</p>
              </CeramicRecess>
              <CeramicRecess as="button" type="button" className="quick-tile" onClick={()=>goTo('monitor')}>
                <div className="quick-tile-top"><Terminal size={14}/><span>Python 进程</span><ArrowUpRight size={14} className="quick-arrow"/></div>
                <strong>{state?`${state.python.length} 个运行中`:'检测中…'}</strong>
                <p className="hint">{state?.python?.[0]?.Name||'点击查看显卡与实时日志'}</p>
              </CeramicRecess>
              <CeramicRecess as="button" type="button" className="quick-tile" onClick={()=>goTo('config')}>
                <div className="quick-tile-top"><Network size={14}/><span>隧道域名</span><ArrowUpRight size={14} className="quick-arrow"/></div>
                <strong className="font-mono" title={tunnelUrl||''}>{tunnelUrl?tunnelUrl.replace(/^https?:\/\//,''):'未配置'}</strong>
                <p className="hint">{ngrokState.installed===false?'尚未安装 ngrok':ngrokState.authed?'认证令牌已就绪':'待配置 ngrok 认证令牌'}</p>
              </CeramicRecess>
            </div>
          </CeramicCard>
        </>}
        {view==='monitor'&&<>
          <div className="telemetry">
            <Panel title="显卡" icon={Cpu}>
              <ErrorText text={gpuError}/>
              {gpus?(gpus.length?gpus.map((g,i)=><Gpu key={i} gpu={g}/>):<p className="hint">{gpuNotice||'当前设备未检测到可用 NVIDIA 显卡'}</p>):!gpuError&&<Spinner size="sm"/>}
            </Panel>
            <Panel title="Python 进程" icon={Terminal} action={state&&<span className="pill-badge">{state.python.length} 个进程</span>}>
              <CeramicRecess className="processes-well">
                {state?.python.map(p=><div key={p.ProcessId} className="process">
                  <p>{p.Name}<span className="hint">PID {p.ProcessId}</span></p>
                  <code title={p.ExecutablePath||'路径不可见'}>{p.ExecutablePath||'路径不可见'}</code>
                </div>)}
                {state&&!state.python.length&&<p className="hint py-3 text-center">无运行进程</p>}
              </CeramicRecess>
            </Panel>
          </div>
          <CeramicCard aria-label="日志">
            <div className="logbar">
              <Tabs selectedKey={logMode} onSelectionChange={setLogMode}><CeramicTabsList aria-label="日志来源"><Tabs.Tab id="gateway">MCP 日志<CeramicTabsIndicator/></Tabs.Tab><Tabs.Tab id="tunnel">隧道日志<CeramicTabsIndicator/></Tabs.Tab><Tabs.Tab id="project">项目日志<CeramicTabsIndicator/></Tabs.Tab></CeramicTabsList></Tabs>
              <div className="log-controls">
                <CeramicToggle label="自动更新" selected={autoLogs} onChange={setAutoLogs}/>
                <CeramicToggle label="跟随滚动" selected={follow} onChange={setFollow}/>
                <div className="log-actions">
                  <CeramicButton size="sm" variant="secondary" isIconOnly aria-label="复制日志" isDisabled={!logText} onPress={()=>run('copy-log',async()=>{await navigator.clipboard.writeText(logText);notify('日志已复制')})}><Copy size={14}/></CeramicButton>
                  <CeramicButton size="sm" variant="secondary" isIconOnly aria-label={logExpanded?'收起日志高度':'展开日志高度'} onPress={()=>setLogExpanded(v=>!v)}>{logExpanded?<Minimize2 size={14}/>:<Maximize2 size={14}/>}</CeramicButton>
                </div>
              </div>
            </div>
            {logMode==='project'&&<TextField className="project-log-bar" value={logPath} onChange={setLogPath}><Label>日志路径</Label><CeramicInput placeholder="D:\软件\labgpu\logs\train.log"/></TextField>}
            <ErrorText text={logError}/>
            <pre ref={logBox} aria-label="日志内容" className={`console${logExpanded?' expanded':''}`}>{logText||(!autoLogs?'已暂停':logMode==='project'&&!settledPath?'请输入日志路径':logError?'':'加载中…')}</pre>
          </CeramicCard>
        </>}
        {view==='config'&&<>
          <Panel title="隧道配置" icon={Network} action={ngrokState.installed===false?<CeramicButton size="sm" variant="primary" isDisabled={!!busy} onPress={()=>run('ngrok-install',async()=>{const r=await api('ngrok-install',{},undefined,240000);setNgrokState({installed:!!r.ngrokInstalled,authed:!!r.ngrokAuthed});notify(r.message)})}>{busy==='ngrok-install'?<Spinner size="sm"/>:<Download size={14}/>}{busy==='ngrok-install'?'安装中…':'安装 ngrok'}</CeramicButton>:ngrokState.installed!=null?<Status ready={ngrokState.authed}>{ngrokState.authed?'令牌已配置':'未配置令牌'}</Status>:null}>
            <div className="fields">
              <div className="field-row">
                <TextField className="setting-field" value={ngrokToken} onChange={setNgrokToken}>
                  <Label>ngrok 认证令牌</Label>
                  <CeramicInput type="password" placeholder={ngrokState.authed?'粘贴新的 Authtoken 以更换令牌':'粘贴 ngrok 控制台中的 Authtoken'}/>
                </TextField>
                <CeramicButton variant="secondary" isDisabled={!!busy||!ngrokToken.trim()||ngrokState.installed===false} onPress={()=>run('ngrok-auth',async()=>{const r=await api('ngrok-auth',{token:ngrokToken});setNgrokToken('');setNgrokState({installed:true,authed:true});notify(r.message)})}>{busy==='ngrok-auth'?<Spinner size="sm"/>:<Check size={15}/>}保存认证令牌</CeramicButton>
              </div>
              <div className="field-row">
                <TextField className="setting-field" value={tunnelUrl} onChange={setTunnelUrl}><Label>公网域名</Label><CeramicInput placeholder="https://example.ngrok-free.dev"/></TextField>
                <CeramicButton variant="primary" isDisabled={!!busy||!tunnelUrl} onPress={()=>run('tunnel-save',async()=>{const r=await api('tunnel-config',{tunnelUrl});notify(r.message)})}>{busy==='tunnel-save'?<Spinner size="sm"/>:<Check size={15}/>}保存隧道配置</CeramicButton>
              </div>
              <p className="hint">令牌保存在本机 ngrok 配置中。转发端口 3001，路径 /mcp。</p>
            </div>
          </Panel>
          <Panel title="授权目录" icon={Folder} action={<CeramicButton size="sm" variant="secondary" isDisabled={!cfg} onPress={addDirectory}><Plus size={14}/>添加目录</CeramicButton>}>
            <ErrorText text={configError}/>
            <div className="directory-form">
              <div className="directory-paths" ref={directoryList}>{dirs.map((dir,i)=><div key={i} className="flex items-center gap-2"><CeramicInput wrapperClassName="min-w-0 flex-1" aria-label={`授权目录 ${i+1}`} placeholder="例如：D:\Projects\my-app" className="font-mono text-sm" value={dir} onChange={event=>setDirs(previous=>previous.map((value,j)=>j===i?event.target.value:value))}/><CeramicButton isIconOnly variant="ghost" aria-label={`移除目录 ${i+1}`} onPress={()=>setDirs(previous=>previous.filter((_,j)=>j!==i))}><X size={16}/></CeramicButton></div>)}</div>
              <div className="directory-foot">
                <span className="hint">请填写本机绝对路径，授权自动包含子目录；保存后重启 MCP 生效。</span>
                <CeramicButton variant="primary" isDisabled={!!busy||!cfg} onPress={()=>run('save',async()=>{const r=await api('directories',{directories:dirs.map(d=>d.trim()).filter(Boolean)});setDirs(r.directories);setCfg(previous=>({...previous,directories:r.directories}));notify('已保存，重启 MCP 后生效')})}>{busy==='save'?<Spinner size="sm"/>:<Check size={15}/>}保存目录</CeramicButton>
              </div>
            </div>
          </Panel>
          <ToolPanel guard={toolGuard} discoveredCount={tools?.tools?.length} discovered={online&&state?.isGateway&&!statusError&&!toolError?tools?.tools:null}><ErrorText text={toolError}/>{!online?<p className="hint">服务未运行</p>:tools?<CeramicRecess className="tool-readonly-well"><div className="tool-readonly-grid">{tools.tools.map(t=><div key={t.name} className="tool-row"><code className="break-all">{t.name}</code><p className="hint" title={t.title!==t.name?t.title:''}>{t.title!==t.name?t.title:'—'}</p></div>)}</div></CeramicRecess>:!toolError&&<Spinner size="sm"/>}</ToolPanel>
          <CeramicCard className="terminal"><details><summary className="cursor-pointer">终端设置</summary><div className="terminal-body"><p>默认 Shell：<code className="pill-badge font-mono">{cfg?.defaultShell||'—'}</code></p><div className="space-y-2"><p className="hint">命令限制</p><CeramicRecess className="terminal-code font-mono">{cfg?.blockedCommands?.join(', ')||'—'}</CeramicRecess></div></div></details></CeramicCard>
        </>}
      </main>
    </div>
    <Modal isOpen={!!confirm} onOpenChange={open=>{if(!open)setConfirm(null)}}><Modal.Backdrop><Modal.Container size="sm"><CeramicModalDialog><Modal.CloseTrigger/><Modal.Header><Modal.Heading>{confirm==='shutdown'?'退出管理台？':(confirm?.includes('restart')?'重启':'停止')+(confirm?.startsWith('tunnel-')?'隧道':' MCP')+'？'}</Modal.Heading></Modal.Header><Modal.Body><p className="text-sm leading-7 text-muted">{confirm==='shutdown'?'将同时停止隧道和 MCP 服务，并关闭后台管理台进程。之后可双击桌面图标重新启动。':confirm?.startsWith('tunnel-')?'公网连接将暂时中断。':'当前连接将断开，过程输出会话可能丢失。'}</p></Modal.Body><Modal.Footer><CeramicButton variant="secondary" onPress={()=>setConfirm(null)}>取消</CeramicButton><CeramicButton variant="primary" onPress={()=>{const action=confirm;setConfirm(null);if(action==='shutdown')run('shutdown',shutdownManager);else run(action,()=>service(action.replace('tunnel-',''),action.startsWith('tunnel-')?'tunnel':'mcp'))}}>确认</CeramicButton></Modal.Footer></CeramicModalDialog></Modal.Container></Modal.Backdrop></Modal>
  </div>;
}
export function App(props) {
  return <OynProvider><ManagerApp {...props}/></OynProvider>;
}
if(typeof document!=='undefined')createRoot(document.getElementById('root')).render(<App/>);
