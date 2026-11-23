import assert from "node:assert/strict";
import React from "react";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { JSDOM } = require("jsdom");
const dom = new JSDOM('<!doctype html><div id="root"></div>', {
  url: "http://localhost:3100/login",
  pretendToBeVisual: true,
});
const w = dom.window;
Object.defineProperty(globalThis, "self", { value: w, configurable: true });
for (const key of [
  "window",
  "document",
  "navigator",
  "HTMLElement",
  "HTMLInputElement",
  "HTMLSelectElement",
  "HTMLFormElement",
  "Event",
  "MouseEvent",
  "MutationObserver",
])
  Object.defineProperty(globalThis, key, {
    value: key === "window" ? w : w[key],
    configurable: true,
  });
Object.defineProperty(globalThis, "FormData", {
  value: w.FormData,
  configurable: true,
});
Object.defineProperty(globalThis, "sessionStorage", {
  value: w.sessionStorage,
  configurable: true,
});
Object.defineProperty(globalThis, "localStorage", {
  value: w.localStorage,
  configurable: true,
});
w.matchMedia = () => ({
  matches: false,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {},
});
const { createRoot } = await import("react-dom/client");
const { AppRouterContext } = await import(
  "next/dist/shared/lib/app-router-context.shared-runtime.js"
);
const { PathnameContext } = await import(
  "next/dist/shared/lib/hooks-client-context.shared-runtime.js"
);
const { default: Stockroom } = await import("../src/components/Stockroom");
let path = "/login";
const root = createRoot(document.getElementById("root")!);
const router = {
  push: (p: string) => {
    path = p;
    render();
  },
  replace: (p: string) => {
    path = p;
    render();
  },
  prefetch: () => Promise.resolve(),
  back() {},
  forward() {},
  refresh() {},
};
function render() {
  root.render(
    <AppRouterContext.Provider value={router as never}>
      <PathnameContext.Provider value={path}>
        <Stockroom />
      </PathnameContext.Provider>
    </AppRouterContext.Provider>,
  );
}
async function wait(fn: () => boolean) {
  for (let i = 0; i < 200; i++) {
    if (fn()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error("Espera agotada: " + document.body.textContent?.slice(-1000));
}
function select(label: string, value: string) {
  const el = Array.from(document.querySelectorAll("label"))
    .find((l) => l.textContent?.startsWith(label))
    ?.querySelector("select");
  if (!el) throw new Error("Select ausente: " + label);
  el.value = value;
  el.dispatchEvent(new w.Event("change", { bubbles: true }));
}
function text() {
  return document.body.textContent || "";
}
function input(name: string, value: string) {
  const el = document.querySelector(
    `input[name="${name}"]`,
  )! as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(
    w.HTMLInputElement.prototype,
    "value",
  )!.set!;
  setter.call(el, value);
  el.dispatchEvent(new w.Event("input", { bubbles: true }));
}
async function main() {
  render();
  await wait(() => text().includes("Inicia sesión"));
  input("email", "admin@dtech.com");
  input("password", "EmulatorOnly123!");
  document
    .querySelector("form")!
    .dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  await wait(() => text().includes("Actividad reciente"));
  assert.match(text(), /Usuarios y permisos/);
  assert.ok(document.querySelectorAll("nav a").length >= 8);
  router.push("/inventario");
  await wait(() => text().includes("Registrar equipo o material"));
  assert.match(text(), /MAT-003/);
  router.push("/reportes");
  await wait(() => text().includes("Exportar movimientos CSV"));
  assert.match(text(), /Consumo por proyecto/);
  router.push("/movimientos");
  await wait(() => text().includes("Confirmar movimiento"));
  assert.equal(document.querySelectorAll("select").length >= 3, true);
  select("Operación", "ENTRY");
  await wait(() => !text().includes("Técnico responsable"));
  select("Equipo o material", "MAT-003");
  input("quantity", "5");
  document
    .querySelector("form")!
    .dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  await wait(() => text().includes("Movimiento guardado y sincronizado."));
  router.push("/inventario");
  await wait(() => text().includes("Registrar equipo o material"));
  const material = Array.from(document.querySelectorAll("tr")).find((r) =>
    r.textContent?.includes("MAT-003"),
  );
  assert.match(material?.textContent || "", /13/);
  const { inventoryService } = await import("../src/services/inventoryService");
  const { authService } = await import("../src/services/authService");
  const people = await authService.getUsers(),
    technician = people.find((u) => u.email === "tecnico@dtech.com")!;
  const result = await inventoryService.registerMovement({
    type: "EXIT",
    equipmentId: "MAT-003",
    projectId: "PRJ-001",
    technicianId: technician.id,
    quantity: 3,
    location: "Torre 1",
    notes: "Integración UI/servicio",
  });
  const assignment = result.assignments.find(
    (a) =>
      a.equipmentId === "MAT-003" &&
      a.technicianId === technician.id &&
      a.quantity === 3,
  )!;
  await inventoryService.registerMovement({
    type: "INSTALL",
    equipmentId: "MAT-003",
    projectId: "PRJ-001",
    technicianId: technician.id,
    assignmentId: assignment.id,
    quantity: 1,
    location: "Piso 1",
    notes: "Instalación emulada",
  });
  await inventoryService.registerMovement({
    type: "RETURN",
    equipmentId: "MAT-003",
    projectId: "PRJ-001",
    technicianId: technician.id,
    assignmentId: assignment.id,
    quantity: 1,
    location: "Bodega principal",
    notes: "Retorno emulado",
    reason: "Sobrante",
    condition: "GOOD",
  });
  const after = await inventoryService.load();
  assert.equal(after.equipment.find((e) => e.id === "MAT-003")!.stock, 11);
  assert.equal(
    after.assignments.find((a) => a.id === assignment.id)!.installedQuantity,
    1,
  );
  assert.equal(
    after.assignments.find((a) => a.id === assignment.id)!.returnedQuantity,
    1,
  );

  const logout = Array.from(document.querySelectorAll("button")).find(
    (b) => b.textContent === "Cerrar sesión",
  )!;
  logout.click();
  await wait(() => text().includes("Inicia sesión"));
  input("email", "tecnico@dtech.com");
  input("password", "EmulatorOnly123!");
  document
    .querySelector("form")!
    .dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  await wait(() => text().includes("Actividad reciente"));
  assert.equal(
    Array.from(document.querySelectorAll("nav a")).some(
      (a) => a.textContent === "Usuarios y permisos",
    ),
    false,
  );
  router.push("/movimientos");
  await wait(() => text().includes("Confirmar movimiento"));
  assert.equal(document.querySelector('option[value="ENTRY"]'), null);
  console.log(
    "PASS UI emulada: login admin/técnico, navegación, inventario, reportes, formulario de entrada, transacciones reales de salida/instalación/devolución, logout y permisos visuales.",
  );
  root.unmount();
  dom.window.close();
}
main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    root.unmount();
    dom.window.close();
    process.exit(1);
  });
