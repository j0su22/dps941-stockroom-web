import {
  doc,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { firebaseServices } from "./firebase";
import { authService } from "./authService";
import { warehouseChange } from "../domain/warehouse";
import type { Equipment, Project, User, UserRole } from "../types/models";
export const adminService = {
  async warehouse(
    type: "ENTRY" | "TRANSFER",
    equipmentId: string,
    quantity: number,
    destination: string,
    notes: string,
    id: string,
  ) {
    const actor = await authService.requireUser();
    const { db } = firebaseServices();
    if (notes.length > 500) throw new Error("Máximo 500 caracteres.");
    await runTransaction(db, async (tx) => {
      const er = doc(db, "equipment", equipmentId),
        mr = doc(db, "movements", id);
      const [e, existing, a] = await Promise.all([
        tx.get(er),
        tx.get(mr),
        tx.get(doc(db, "users", actor.id)),
      ]);
      if (existing.exists()) return;
      if (!e.exists() || !a.exists())
        throw new Error("Registro no disponible.");
      const old = e.data() as Equipment;
      const current = a.data() as User;
      const next = warehouseChange(old, type, quantity, destination, current);
      tx.set(er, { ...next, lastMovementId: id });
      tx.set(mr, {
        id,
        type,
        equipmentId,
        quantity,
        origin: type === "ENTRY" ? "Proveedor" : old.location,
        destination: next.location,
        responsibleUserId: actor.id,
        responsibleName: current.name,
        actorUserId: actor.id,
        date: new Date().toISOString(),
        notes: notes.trim(),
        createdAt: serverTimestamp(),
      });
    });
  },
  async equipment(e: Equipment) {
    const { db } = firebaseServices();
    await runTransaction(db, async (tx) => {
      const ref = doc(db, "equipment", e.id);
      if ((await tx.get(ref)).exists()) throw new Error("El código ya existe.");
      tx.set(ref, { ...e });
    });
  },
  async project(p: Project) {
    const { db } = firebaseServices();
    await runTransaction(db, async (tx) => {
      const ref = doc(db, "projects", p.id);
      if ((await tx.get(ref)).exists())
        throw new Error("El proyecto ya existe.");
      tx.set(ref, { ...p });
    });
  },
  async projectStatus(id: string, status: Project["status"]) {
    await updateDoc(doc(firebaseServices().db, "projects", id), { status });
  },
  async user(id: string, role: UserRole, active: boolean) {
    await updateDoc(doc(firebaseServices().db, "users", id), { role, active });
  },
};
