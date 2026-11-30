"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { authService } from "@/services/authService";
import { inventoryService } from "@/services/inventoryService";
import { adminService } from "@/services/adminService";
import { errorMessage } from "@/domain/validation";
import {
  getAlerts,
  pendingQuantity,
  visibleAssignments,
  visibleMovements,
  visibleProjects,
} from "@/domain/inventory";
import type {
  Database,
  Equipment,
  HistoryMovementType,
  MovementInput,
  User,
  UserRole,
} from "@/types/models";
import { StockroomProvider, useStockroom } from "@/context/StockroomContext";
import WeeklyMovementsChart from "./WeeklyMovementsChart";
const labels: Record<HistoryMovementType, string> = {
  ENTRY: "Entrada",
  EXIT: "Salida",
  INSTALL: "Instalación",
  RETURN: "Devolución",
  TRANSFER: "Traslado",
};
const roles: Record<UserRole, string> = {
  ADMIN: "Administración",
  WAREHOUSE: "Bodega",
  TECHNICIAN: "Técnico",
};
const nav = [
  ["dashboard", "Panel general"],
  ["inventario", "Inventario"],
  ["movimientos", "Movimientos"],
  ["proyectos", "Proyectos"],
  ["reportes", "Reportes"],
  ["alertas", "Alertas"],
  ["usuarios", "Usuarios y permisos"],
  ["configuracion", "Mi cuenta"],
];
const fmt = (date: string) => new Date(date).toLocaleString("es-SV");
function Field({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="field">
      {label}
      <input {...props} />
    </label>
  );
}
function Select({
  label,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className="field">
      {label}
      <select {...props}>{children}</select>
    </label>
  );
}
function csvDownload(rows: (string | number)[][]) {
  const body =
    "\ufeff" +
    rows
      .map((r) =>
        r
          .map(
            (v) =>
              '"' +
              String(v)
                .replace(/^[=+@\-]/, "'$&")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
  const url = URL.createObjectURL(
    new Blob([body], { type: "text/csv;charset=utf-8;" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "stockroom-movimientos.csv";
  a.click();
  URL.revokeObjectURL(url);
}
export default function Stockroom() {
  return (
    <StockroomProvider>
      <Workspace />
    </StockroomProvider>
  );
}
function Workspace() {
  const path = usePathname(),
    router = useRouter();
  const section = path.split("/")[1] || "dashboard",
    detailId = decodeURIComponent(path.split("/")[2] || "");
  const { user, ready, db, users, loaded, error: dataError } = useStockroom();
  const [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [query, setQuery] = useState("");
  const locked = useRef(false);
  useEffect(() => {
    if (ready && !user && section !== "login") router.replace("/login");
    if (ready && user && section === "login") router.replace("/dashboard");
  }, [ready, user, section, router]);
  async function action(
    fn: () => Promise<unknown>,
    success = "Operación guardada.",
  ) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
      setMessage(success);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
      locked.current = false;
    }
  }
  if (!ready)
    return (
      <main className="auth">
        <p role="status">Preparando sesión…</p>
      </main>
    );
  if (!user)
    return (
      <Login
        busy={busy}
        error={error || dataError}
        message={message}
        action={action}
      />
    );
  const assignments = visibleAssignments(db, user),
    movements = visibleMovements(db, user),
    projects = visibleProjects(db, user),
    alerts = getAlerts(db, user);
  const staff = user.role !== "TECHNICIAN";
  const equipment = db.equipment.filter((e) =>
    [e.name, e.code, e.serialNumber, e.macAddress, e.category]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const chosen = db.equipment.find((e) => e.id === detailId),
    project = projects.find((p) => p.id === detailId);
  const filteredMovements = movements.filter(
    (m) =>
      !query ||
      [
        labels[m.type],
        db.equipment.find((e) => e.id === m.equipmentId)?.name,
        m.responsibleName,
        m.notes,
        m.id,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const weekly = Array.from({ length: 7 }, (_, i) => {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - 6 + i);
    const end = new Date(day);
    end.setDate(end.getDate() + 1);
    const list = movements.filter(
      (m) => new Date(m.date) >= day && new Date(m.date) < end,
    );
    return {
      week: day.toLocaleDateString("es-SV", { weekday: "short" }),
      exits: list
        .filter((m) => m.type === "EXIT")
        .reduce((n, m) => n + m.quantity, 0),
      returns: list
        .filter((m) => m.type === "RETURN")
        .reduce((n, m) => n + m.quantity, 0),
    };
  });
  return (
    <div className="workspace">
      <aside className="sidebar">
        <Link href="/dashboard" className="brand">
          STOCKROOM<span>GRUPO DTECH</span>
        </Link>
        <nav aria-label="Principal">
          {nav
            .filter(([key]) => key !== "usuarios" || user.role === "ADMIN")
            .map(([key, title]) => (
              <Link
                key={key}
                href={"/" + key}
                className={section === key ? "active" : ""}
                onClick={() => {
                  setQuery("");
                  setMessage("");
                }}
              >
                {title}
                {key === "alertas" && alerts.length > 0 ? (
                  <b>{alerts.length}</b>
                ) : null}
              </Link>
            ))}
        </nav>
        <div className="identity">
          <strong>{user.name}</strong>
          <small>{roles[user.role]}</small>
          <button
            disabled={busy}
            onClick={() =>
              void action(() => authService.logout(), "Sesión cerrada.")
            }
          >
            Cerrar sesión
          </button>
        </div>
      </aside>
      <div className="main">
        <header>
          <span>Inventario y trazabilidad</span>
          <span className="badge">{roles[user.role]}</span>
        </header>
        <main>
          <div className="heading">
            <div>
              <p className="eyebrow">GRUPO DTECH / OPERACIÓN</p>
              <h1>
                {nav.find(([key]) => key === section)?.[1] || "Stockroom"}
              </h1>
            </div>
            <span className="live">● Datos compartidos</span>
          </div>
          {(error || dataError) && (
            <p role="alert" className="error">
              {error || dataError}
            </p>
          )}
          {message && (
            <p role="status" className="success">
              {message}
            </p>
          )}
          {!loaded ? (
            <p role="status">Consultando Firestore…</p>
          ) : (
            <>
              {(section === "dashboard" || section === "reportes") && (
                <>
                  <div className="metrics">
                    {[
                      ["Referencias", db.equipment.length],
                      [
                        "Unidades disponibles",
                        db.equipment.reduce((n, e) => n + e.stock, 0),
                      ],
                      [
                        "Unidades pendientes",
                        assignments.reduce((n, a) => n + pendingQuantity(a), 0),
                      ],
                      ["Alertas", alerts.length],
                    ].map(([label, value]) => (
                      <article className="card metric" key={label}>
                        <span>{label}</span>
                        <strong>{value}</strong>
                      </article>
                    ))}
                  </div>
                  <div className="two">
                    <section className="card">
                      <h2>Salidas y devoluciones · últimos 7 días</h2>
                      <p>
                        Unidades registradas en los movimientos visibles de tu
                        sesión.
                      </p>
                      <WeeklyMovementsChart data={weekly} />
                    </section>
                    <section className="card">
                      <h2>Disponibilidad por categoría</h2>
                      {Array.from(
                        new Set(db.equipment.map((e) => e.category)),
                      ).map((category) => (
                        <div className="list-row" key={category}>
                          <span>{category}</span>
                          <strong>
                            {db.equipment
                              .filter((e) => e.category === category)
                              .reduce((n, e) => n + e.stock, 0)}{" "}
                            unidades
                          </strong>
                        </div>
                      ))}
                    </section>
                  </div>
                  {section === "reportes" && (
                    <>
                      <section className="card">
                        <h2>Consumo por proyecto</h2>
                        <p>
                          Instalaciones acumuladas; las devoluciones pendientes
                          no cuentan como consumo.
                        </p>
                        {projects.map((p) => (
                          <div className="list-row" key={p.id}>
                            <Link href={"/proyectos/" + p.id}>{p.name}</Link>
                            <span>
                              {assignments
                                .filter((a) => a.projectId === p.id)
                                .reduce(
                                  (n, a) => n + a.installedQuantity,
                                  0,
                                )}{" "}
                              instaladas
                            </span>
                          </div>
                        ))}
                      </section>
                      <button
                        onClick={() =>
                          csvDownload([
                            [
                              "ID",
                              "Tipo",
                              "Equipo",
                              "Cantidad",
                              "Fecha",
                              "Responsable",
                              "Proyecto",
                            ],
                            ...movements.map((m) => [
                              m.id,
                              labels[m.type],
                              db.equipment.find((e) => e.id === m.equipmentId)
                                ?.name || m.equipmentId,
                              m.quantity,
                              m.date,
                              m.responsibleName,
                              db.projects.find((p) => p.id === m.projectId)
                                ?.name || "Bodega",
                            ]),
                          ])
                        }
                      >
                        Exportar movimientos CSV
                      </button>
                    </>
                  )}
                  {section === "dashboard" && (
                    <section className="card">
                      <h2>Actividad reciente</h2>
                      <History movements={movements.slice(0, 8)} db={db} />
                    </section>
                  )}
                </>
              )}
              {section === "inventario" && (
                <>
                  {chosen ? (
                    <>
                      <section className="card">
                        <Link href="/inventario">← Volver al inventario</Link>
                        <h2>{chosen.name}</h2>
                        <p>
                          {chosen.code} ·{" "}
                          {chosen.kind === "SERIALIZED"
                            ? "Serializado"
                            : "Consumible"}{" "}
                          · {chosen.status}
                        </p>
                        <div className="metrics">
                          <p>
                            Disponible: <strong>{chosen.stock}</strong>
                          </p>
                          <p>
                            Cuarentena:{" "}
                            <strong>{chosen.maintenanceStock}</strong>
                          </p>
                          <p>
                            Mínimo: <strong>{chosen.minimumStock}</strong>
                          </p>
                        </div>
                        <p>
                          {chosen.brand} · {chosen.model} · {chosen.location}
                        </p>
                        <p>
                          Serie: {chosen.serialNumber || "No aplica"} / MAC:{" "}
                          {chosen.macAddress || "No aplica"}
                        </p>
                        <Link href="/movimientos">Registrar movimiento →</Link>
                      </section>
                      <section className="card">
                        <h2>Historial del equipo</h2>
                        <History
                          movements={movements.filter(
                            (m) => m.equipmentId === chosen.id,
                          )}
                          db={db}
                        />
                      </section>
                    </>
                  ) : (
                    <>
                      <Field
                        label="Buscar nombre, código, serie, MAC o categoría"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                      <section className="card table-wrap">
                        <table>
                          <thead>
                            <tr>
                              <th>Equipo / material</th>
                              <th>Código</th>
                              <th>Estado</th>
                              <th>Stock</th>
                              <th>Cuarentena</th>
                              <th>Ubicación</th>
                            </tr>
                          </thead>
                          <tbody>
                            {equipment.map((e) => (
                              <tr key={e.id}>
                                <td>
                                  <Link
                                    href={
                                      "/inventario/" + encodeURIComponent(e.id)
                                    }
                                  >
                                    {e.name}
                                  </Link>
                                  <small>
                                    {e.category} · {e.brand}
                                  </small>
                                </td>
                                <td>{e.code}</td>
                                <td>
                                  <span className="badge">{e.status}</span>
                                </td>
                                <td
                                  className={
                                    e.stock <= e.minimumStock ? "warning" : ""
                                  }
                                >
                                  {e.stock}
                                </td>
                                <td>{e.maintenanceStock}</td>
                                <td>{e.location}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {equipment.length === 0 && <p>Sin resultados.</p>}
                      </section>
                      {staff && <NewEquipment busy={busy} action={action} />}
                    </>
                  )}
                </>
              )}
              {section === "movimientos" && (
                <>
                  <MovementForm
                    db={db}
                    user={user}
                    users={users}
                    busy={busy}
                    action={action}
                  />
                  <Field
                    label="Buscar en historial"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <section className="card">
                    <h2>Historial de movimientos</h2>
                    <History movements={filteredMovements} db={db} />
                  </section>
                </>
              )}
              {section === "proyectos" && (
                <>
                  {project ? (
                    <>
                      <section className="card">
                        <Link href="/proyectos">← Proyectos</Link>
                        <h2>{project.name}</h2>
                        <p>
                          {project.client} · {project.location} ·{" "}
                          {project.status}
                        </p>
                        <h3>Equipo técnico</h3>
                        {project.technicianIds.map((id) => (
                          <p key={id}>
                            {users.find((u) => u.id === id)?.name || id}
                          </p>
                        ))}
                        {user.role === "ADMIN" &&
                          project.status !== "CLOSED" && (
                            <>
                              <form
                                className="inline"
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  const id = String(
                                    new FormData(e.currentTarget).get(
                                      "technician",
                                    ),
                                  );
                                  void action(() =>
                                    inventoryService.addTechnician(
                                      project.id,
                                      id,
                                    ),
                                  );
                                }}
                              >
                                <Select
                                  label="Agregar técnico"
                                  name="technician"
                                  required
                                >
                                  <option value="">Seleccionar</option>
                                  {users
                                    .filter(
                                      (u) =>
                                        u.active &&
                                        u.role === "TECHNICIAN" &&
                                        !project.technicianIds.includes(u.id),
                                    )
                                    .map((u) => (
                                      <option key={u.id} value={u.id}>
                                        {u.name}
                                      </option>
                                    ))}
                                </Select>
                                <button disabled={busy}>Asignar</button>
                              </form>
                              <button
                                disabled={busy}
                                onClick={() => {
                                  const state =
                                    project.status === "PENDING"
                                      ? "IN_PROGRESS"
                                      : "CLOSED";
                                  if (
                                    state === "CLOSED" &&
                                    assignments.some(
                                      (a) =>
                                        a.projectId === project.id &&
                                        pendingQuantity(a) > 0,
                                    )
                                  ) {
                                    setError(
                                      "Resuelve las asignaciones pendientes antes de cerrar.",
                                    );
                                    return;
                                  }
                                  if (
                                    window.confirm(
                                      "¿Cambiar el estado del proyecto a " +
                                        state +
                                        "?",
                                    )
                                  )
                                    void action(() =>
                                      adminService.projectStatus(
                                        project.id,
                                        state,
                                      ),
                                    );
                                }}
                              >
                                {project.status === "PENDING"
                                  ? "Iniciar proyecto"
                                  : "Cerrar proyecto"}
                              </button>
                            </>
                          )}
                      </section>
                      <section className="card">
                        <h2>Asignaciones</h2>
                        {assignments
                          .filter((a) => a.projectId === project.id)
                          .map((a) => (
                            <div className="list-row" key={a.id}>
                              <span>
                                {
                                  db.equipment.find(
                                    (e) => e.id === a.equipmentId,
                                  )?.name
                                }
                                <small>
                                  {
                                    users.find((u) => u.id === a.technicianId)
                                      ?.name
                                  }
                                </small>
                              </span>
                              <span>
                                {a.quantity} entregadas · {a.installedQuantity}{" "}
                                instaladas · {a.returnedQuantity} devueltas ·{" "}
                                {pendingQuantity(a)} pendientes
                              </span>
                            </div>
                          ))}
                      </section>
                    </>
                  ) : (
                    <>
                      <div className="project-grid">
                        {projects.map((p) => {
                          const list = assignments.filter(
                              (a) => a.projectId === p.id,
                            ),
                            total = list.reduce((n, a) => n + a.quantity, 0),
                            resolved = list.reduce(
                              (n, a) =>
                                n + a.installedQuantity + a.returnedQuantity,
                              0,
                            );
                          return (
                            <Link
                              href={"/proyectos/" + p.id}
                              className="card project"
                              key={p.id}
                            >
                              <span className="badge">{p.status}</span>
                              <h2>{p.name}</h2>
                              <p>
                                {p.client} · {p.location}
                              </p>
                              <progress
                                max={total || 1}
                                value={resolved}
                                aria-label="Asignaciones resueltas"
                              />
                              <small>
                                {resolved} de {total} unidades instaladas o
                                devueltas
                              </small>
                            </Link>
                          );
                        })}
                      </div>
                      {projects.length === 0 && (
                        <p>Tu cuenta no tiene proyectos asignados.</p>
                      )}
                      {user.role === "ADMIN" && (
                        <NewProject busy={busy} action={action} />
                      )}
                    </>
                  )}
                </>
              )}
              {section === "alertas" && (
                <section className="card">
                  <h2>Alertas calculadas</h2>
                  {alerts.map((a) => (
                    <div className="list-row" key={a.id}>
                      <Link href={"/inventario/" + a.equipmentId}>
                        {a.title}
                        <small>{a.description}</small>
                      </Link>
                      <span className="warning">Atención</span>
                    </div>
                  ))}
                  {!alerts.length && <p>Sin alertas activas.</p>}
                </section>
              )}
              {section === "usuarios" &&
                (user.role === "ADMIN" ? (
                  <section className="card">
                    <h2>Usuarios y permisos</h2>
                    <p>
                      El registro crea técnicos. Solo administración cambia
                      permisos de otras cuentas. No se permite modificar tu
                      propia cuenta desde este módulo.
                    </p>
                    {users.map((u) => (
                      <form
                        className="user-row"
                        key={u.id}
                        onSubmit={(e) => {
                          e.preventDefault();
                          const f = new FormData(e.currentTarget);
                          if (
                            window.confirm(
                              "¿Guardar permisos de " + u.name + "?",
                            )
                          )
                            void action(() =>
                              adminService.user(
                                u.id,
                                String(f.get("role")) as UserRole,
                                f.get("active") === "on",
                              ),
                            );
                        }}
                      >
                        <div>
                          <strong>{u.name}</strong>
                          <small>{u.email}</small>
                        </div>
                        <Select
                          label="Rol"
                          name="role"
                          defaultValue={u.role}
                          disabled={u.id === user.id}
                        >
                          {Object.entries(roles).map(([id, label]) => (
                            <option key={id} value={id}>
                              {label}
                            </option>
                          ))}
                        </Select>
                        <label>
                          <input
                            type="checkbox"
                            name="active"
                            defaultChecked={u.active}
                            disabled={u.id === user.id}
                          />{" "}
                          Activo
                        </label>
                        <button disabled={busy || u.id === user.id}>
                          Guardar
                        </button>
                      </form>
                    ))}
                  </section>
                ) : (
                  <p role="alert">Esta sección requiere administración.</p>
                ))}
              {section === "configuracion" && (
                <section className="card">
                  <h2>{user.name}</h2>
                  <p>
                    {user.email} · {roles[user.role]}
                  </p>
                  <p>
                    La sesión utiliza Firebase Authentication. Los datos son
                    compartidos con la aplicación móvil.
                  </p>
                  <form
                    className="form-grid"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      void action(
                        () =>
                          authService.changePassword(
                            String(f.get("old")),
                            String(f.get("password")),
                            String(f.get("confirmation")),
                          ),
                        "Contraseña actualizada.",
                      );
                    }}
                  >
                    <Field
                      label="Contraseña actual"
                      name="old"
                      type="password"
                      required
                      autoComplete="current-password"
                    />
                    <Field
                      label="Nueva contraseña"
                      name="password"
                      type="password"
                      required
                      minLength={8}
                      maxLength={128}
                      autoComplete="new-password"
                    />
                    <Field
                      label="Confirmar contraseña"
                      name="confirmation"
                      type="password"
                      required
                      autoComplete="new-password"
                    />
                    <button disabled={busy}>Cambiar contraseña</button>
                  </form>
                  <p>
                    Si accedes con Google, administra tu contraseña desde
                    Google.
                  </p>
                </section>
              )}
            </>
          )}
        </main>
        <footer>STOCKROOM · Grupo Dtech · DPS941</footer>
      </div>
    </div>
  );
}
type Action = (fn: () => Promise<unknown>, success?: string) => Promise<void>;
function Login({
  busy,
  error,
  message,
  action,
}: {
  busy: boolean;
  error: string;
  message: string;
  action: Action;
}) {
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  return (
    <main className="auth">
      <section className="auth-story">
        <p className="eyebrow">GRUPO DTECH</p>
        <h1>
          Tu inventario.
          <br />
          Siempre conectado.
        </h1>
        <p>Equipos, proyectos y trazabilidad en una misma plataforma.</p>
        <span>STOCKROOM / WEB + MÓVIL</span>
      </section>
      <section className="auth-form">
        <h1>STOCKROOM</h1>
        <h2>
          {mode === "login"
            ? "Inicia sesión"
            : mode === "register"
              ? "Crea tu cuenta técnica"
              : "Recupera tu acceso"}
        </h2>
        <p>Gestiona los recursos de tu equipo.</p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="success" role="status">
            {message}
          </p>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              email = String(f.get("email")),
              password = String(f.get("password"));
            void action(
              () =>
                mode === "reset"
                  ? authService.resetPassword(email)
                  : mode === "register"
                    ? authService.register(
                        String(f.get("name")),
                        email,
                        password,
                        String(f.get("confirmation")),
                      )
                    : authService.login(email, password),
              mode === "reset"
                ? "Si existe una cuenta, revisa tu correo para recuperar el acceso."
                : "Acceso correcto.",
            );
          }}
        >
          {mode === "register" && (
            <Field
              label="Nombre completo"
              name="name"
              required
              minLength={3}
              maxLength={80}
              autoComplete="name"
            />
          )}
          <Field
            label="Correo electrónico"
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
          />
          {mode !== "reset" && (
            <Field
              label="Contraseña"
              name="password"
              type="password"
              required
              minLength={mode === "register" ? 8 : 1}
              maxLength={128}
              autoComplete={
                mode === "register" ? "new-password" : "current-password"
              }
            />
          )}{" "}
          {mode === "register" && (
            <>
              <Field
                label="Confirmar contraseña"
                name="confirmation"
                type="password"
                required
                autoComplete="new-password"
              />
              <p>Mínimo 8 caracteres, una letra y un número.</p>
            </>
          )}
          <button disabled={busy}>
            {busy
              ? "Procesando…"
              : mode === "reset"
                ? "Enviar recuperación"
                : mode === "register"
                  ? "Registrarme"
                  : "Ingresar"}
          </button>
        </form>
        {mode === "login" && (
          <button
            className="secondary"
            disabled={busy}
            onClick={() =>
              void action(() => authService.google(), "Acceso correcto.")
            }
          >
            Continuar con Google
          </button>
        )}
        <div className="auth-links">
          <button
            className="text-button"
            onClick={() => setMode(mode === "login" ? "register" : "login")}
            disabled={busy}
          >
            {mode === "login" ? "Crear cuenta" : "Volver al inicio de sesión"}
          </button>
          {mode === "login" && (
            <button
              className="text-button"
              onClick={() => setMode("reset")}
              disabled={busy}
            >
              Olvidé mi contraseña
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
function History({
  movements,
  db,
}: {
  movements: Database["movements"];
  db: Database;
}) {
  return (
    <>
      {!movements.length && <p>Sin movimientos registrados.</p>}
      {movements.map((m) => (
        <details key={m.id} className="history">
          <summary>
            <span className="badge">{labels[m.type] || m.type}</span>{" "}
            <strong>
              {db.equipment.find((e) => e.id === m.equipmentId)?.name ||
                m.equipmentId}
            </strong>
            <span>
              {m.quantity} unidad(es) · {fmt(m.date)}
            </span>
          </summary>
          <p>
            {m.origin} → {m.destination}
          </p>
          <p>
            Responsable: {m.responsibleName} · Proyecto:{" "}
            {db.projects.find((p) => p.id === m.projectId)?.name ||
              "Operación de bodega"}
          </p>
          <p>
            {m.notes} {m.reason} {m.condition}
          </p>
          <small>
            ID: {m.id} · Autor: {m.actorUserId}
          </small>
          {m.evidenceUri && (
            <Image
              src={m.evidenceUri}
              alt="Evidencia de instalación"
              className="evidence"
              width={640}
              height={480}
              unoptimized
            />
          )}
        </details>
      ))}
    </>
  );
}
function NewEquipment({ busy, action }: { busy: boolean; action: Action }) {
  const [kind, setKind] = useState("CONSUMABLE");
  return (
    <section className="card">
      <h2>Registrar equipo o material</h2>
      <p>
        Se crea sin existencias. Registra una entrada para ingresar unidades y
        conservar la trazabilidad.
      </p>
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            code = String(f.get("code")).trim().toUpperCase();
          void action(() =>
            adminService.equipment({
              id: code,
              code,
              name: String(f.get("name")).trim(),
              category: String(f.get("category")).trim(),
              brand: String(f.get("brand")).trim(),
              model: String(f.get("model")).trim(),
              kind: kind as Equipment["kind"],
              serialNumber: String(f.get("serialNumber")).trim(),
              macAddress: String(f.get("macAddress")).trim(),
              location: "Bodega principal",
              stock: 0,
              maintenanceStock: 0,
              minimumStock: Number(f.get("minimumStock")),
              status: "IN_STOCK",
            }),
          );
        }}
      >
        <Field
          label="Código único"
          name="code"
          pattern="[A-Za-z0-9_-]{1,40}"
          required
          maxLength={40}
        />
        <Field label="Nombre" name="name" required maxLength={120} />
        <Field label="Categoría" name="category" required maxLength={80} />
        <Field label="Marca" name="brand" maxLength={80} />
        <Field label="Modelo" name="model" maxLength={80} />
        <Select
          label="Tipo"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          <option value="CONSUMABLE">Consumible</option>
          <option value="SERIALIZED">Serializado</option>
        </Select>
        <Field
          label="Número de serie"
          name="serialNumber"
          required={kind === "SERIALIZED"}
          maxLength={100}
        />
        <Field label="MAC" name="macAddress" maxLength={100} />
        <Field
          label="Stock mínimo"
          name="minimumStock"
          type="number"
          min={0}
          max={1000000}
          step={1}
          defaultValue={0}
          required
        />
        <button disabled={busy}>Crear referencia</button>
      </form>
    </section>
  );
}
function NewProject({ busy, action }: { busy: boolean; action: Action }) {
  return (
    <section className="card">
      <h2>Nuevo proyecto</h2>
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void action(() =>
            adminService.project({
              id: "PRJ-" + crypto.randomUUID(),
              name: String(f.get("name")).trim(),
              client: String(f.get("client")).trim(),
              location: String(f.get("location")).trim(),
              status: "PENDING",
              technicianIds: [],
            }),
          );
        }}
      >
        {["name", "client", "location"].map((name, i) => (
          <Field
            key={name}
            label={["Nombre", "Cliente", "Ubicación"][i]}
            name={name}
            required
            maxLength={120}
          />
        ))}
        <button disabled={busy}>Crear proyecto</button>
      </form>
    </section>
  );
}
function MovementForm({
  db,
  user,
  users,
  busy,
  action,
}: {
  db: Database;
  user: User;
  users: User[];
  busy: boolean;
  action: Action;
}) {
  const [type, setType] = useState<HistoryMovementType>("EXIT"),
    [equipmentId, setEquipmentId] = useState(""),
    [projectId, setProjectId] = useState(""),
    [technicianId, setTechnicianId] = useState(""),
    [assignmentId, setAssignmentId] = useState(""),
    [photo, setPhoto] = useState(""),
    [photoError, setPhotoError] = useState(""),
    [photoBusy, setPhotoBusy] = useState(false);
  const photoSeq = useRef(0);
  const operationId = useRef<string>("");
  const formRef = useRef<HTMLFormElement>(null);
  const warehouse = type === "ENTRY" || type === "TRANSFER";
  const assignments = visibleAssignments(db, user).filter(
      (a) => pendingQuantity(a) > 0,
    ),
    selected = assignments.find((a) => a.id === assignmentId);
  const project = db.projects.find((p) => p.id === projectId);
  const equipment = db.equipment.find((e) => e.id === equipmentId);
  function changed() {
    operationId.current = "";
  }
  async function image(file?: File) {
    const seq = ++photoSeq.current;
    setPhoto("");
    setPhotoError("");
    if (!file) {
      setPhotoBusy(false);
      return;
    }
    setPhotoBusy(true);
    try {
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 10e6
      )
        throw new Error("Usa una imagen JPG, PNG o WebP de hasta 10 MB.");
      const bitmap = await createImageBitmap(file);
      try {
        const canvas = document.createElement("canvas"),
          scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("No se pudo procesar la imagen.");
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const result = canvas.toDataURL("image/jpeg", 0.35);
        if (result.length > 180000)
          throw new Error(
            "La miniatura supera el límite. Selecciona otra imagen.",
          );
        if (seq === photoSeq.current) {
          setPhoto(result);
          changed();
        }
      } finally {
        bitmap.close();
      }
    } catch (e) {
      if (seq === photoSeq.current) setPhotoError(errorMessage(e));
    } finally {
      if (seq === photoSeq.current) setPhotoBusy(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      quantity = Number(f.get("quantity")),
      notes = String(f.get("notes") || ""),
      location = String(f.get("location") || "");
    await action(async () => {
      if (warehouse) {
        operationId.current ||= crypto.randomUUID();
        await adminService.warehouse(
          type,
          equipmentId,
          quantity,
          location,
          notes,
          operationId.current,
        );
      } else {
        const input: MovementInput = {
          type,
          equipmentId:
            type === "EXIT" ? equipmentId : selected?.equipmentId || "",
          projectId: type === "EXIT" ? projectId : selected?.projectId || "",
          technicianId:
            type === "EXIT"
              ? user.role === "TECHNICIAN"
                ? user.id
                : technicianId
              : selected?.technicianId || "",
          assignmentId: selected?.id,
          quantity,
          location: type === "RETURN" ? "Bodega principal" : location,
          notes,
          ...(type === "RETURN"
            ? {
                condition: String(f.get("condition")) as
                  | "GOOD"
                  | "REVIEW"
                  | "DAMAGED",
                reason: String(f.get("reason") || ""),
              }
            : {}),
          ...(type === "INSTALL" && photo ? { evidenceUri: photo } : {}),
        };
        await inventoryService.registerMovement(input);
      }
      operationId.current = "";
      formRef.current?.reset();
      setEquipmentId("");
      setProjectId("");
      setAssignmentId("");
      setTechnicianId("");
      setPhoto("");
    }, "Movimiento guardado y sincronizado.");
  }
  return (
    <section className="card">
      <h2>Registrar movimiento</h2>
      <form
        ref={formRef}
        className="form-grid"
        onSubmit={(e) => void submit(e)}
        onChange={changed}
      >
        <Select
          label="Operación"
          value={type}
          onChange={(e) => {
            setType(e.target.value as HistoryMovementType);
            setAssignmentId("");
            setPhoto("");
            setPhotoError("");
            photoSeq.current++;
            setPhotoBusy(false);
          }}
        >
          {Object.entries(labels)
            .filter(
              ([key]) =>
                user.role !== "TECHNICIAN" ||
                !["ENTRY", "TRANSFER"].includes(key),
            )
            .map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
        </Select>
        {warehouse || type === "EXIT" ? (
          <Select
            label="Equipo o material"
            required
            value={equipmentId}
            onChange={(e) => setEquipmentId(e.target.value)}
          >
            <option value="">Seleccionar</option>
            {db.equipment.map((e) => (
              <option key={e.id} value={e.id}>
                {e.code} · {e.name} · Stock {e.stock}
              </option>
            ))}
          </Select>
        ) : (
          <Select
            label="Asignación pendiente"
            required
            value={assignmentId}
            onChange={(e) => setAssignmentId(e.target.value)}
          >
            <option value="">Seleccionar</option>
            {assignments.map((a) => (
              <option key={a.id} value={a.id}>
                {db.equipment.find((e) => e.id === a.equipmentId)?.name} ·{" "}
                {db.projects.find((p) => p.id === a.projectId)?.name} ·{" "}
                {users.find((u) => u.id === a.technicianId)?.name} ·{" "}
                {pendingQuantity(a)} pendientes
              </option>
            ))}
          </Select>
        )}
        {type === "EXIT" && (
          <>
            <Select
              label="Proyecto"
              required
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                setTechnicianId("");
              }}
            >
              <option value="">Seleccionar</option>
              {visibleProjects(db, user)
                .filter((p) => p.status !== "CLOSED")
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </Select>
            {user.role !== "TECHNICIAN" && (
              <Select
                label="Técnico responsable"
                required
                value={technicianId}
                onChange={(e) => setTechnicianId(e.target.value)}
              >
                <option value="">Seleccionar</option>
                {users
                  .filter(
                    (u) =>
                      u.active &&
                      u.role === "TECHNICIAN" &&
                      project?.technicianIds.includes(u.id),
                  )
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
              </Select>
            )}
          </>
        )}
        <Field
          label="Cantidad"
          name="quantity"
          type="number"
          min={1}
          max={1e9}
          step={1}
          required
          defaultValue={1}
        />
        {!["RETURN", "ENTRY"].includes(type) && (
          <Field
            label={
              type === "TRANSFER"
                ? "Nueva ubicación (se traslada todo el stock)"
                : "Destino / ubicación de instalación"
            }
            name="location"
            required
            maxLength={120}
          />
        )}
        {type === "TRANSFER" && (
          <p>
            Disponible: {equipment?.stock || 0}. El traslado corresponde a toda
            la referencia.
          </p>
        )}
        {type === "RETURN" && (
          <>
            <Select label="Estado de devolución" name="condition">
              <option value="GOOD">Buen estado</option>
              <option value="REVIEW">Revisión</option>
              <option value="DAMAGED">Dañado</option>
            </Select>
            <Field label="Motivo" name="reason" required maxLength={200} />
            <p>
              Destino: Bodega principal. Daño o revisión aumenta cuarentena, no
              disponibilidad.
            </p>
          </>
        )}
        <label className="field">
          Observaciones
          <textarea name="notes" maxLength={500} />
        </label>
        {type === "INSTALL" && (
          <label className="field">
            Evidencia opcional
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={(e) => void image(e.target.files?.[0])}
            />
            {photo && (
              <Image
                src={photo}
                className="evidence"
                alt="Miniatura de evidencia"
                width={640}
                height={480}
                unoptimized
              />
            )}
            {photoBusy && <span>Procesando imagen…</span>}
            {photoError && <span role="alert">{photoError}</span>}
          </label>
        )}
        <button disabled={busy || photoBusy || !!photoError}>
          {busy ? "Guardando…" : "Confirmar movimiento"}
        </button>
      </form>
    </section>
  );
}
