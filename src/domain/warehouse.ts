import type { Equipment, User } from "../types/models";
export function warehouseChange(
  e: Equipment,
  type: "ENTRY" | "TRANSFER",
  quantity: number,
  destination: string,
  actor: User,
) {
  if (!actor.active || !["ADMIN", "WAREHOUSE"].includes(actor.role))
    throw new Error("Solo administración o bodega puede operar.");
  if (!Number.isSafeInteger(quantity) || quantity <= 0 || quantity > 1e9)
    throw new Error("Cantidad entera positiva, máximo mil millones.");
  if (e.status !== "IN_STOCK")
    throw new Error("Solo se opera material disponible en bodega.");
  if (type === "ENTRY") {
    if (
      e.kind === "SERIALIZED" &&
      (e.stock !== 0 || e.maintenanceStock !== 0 || quantity !== 1)
    )
      throw new Error("El serial ya tiene existencias o requiere cantidad 1.");
    if (e.stock + quantity > 1e9)
      throw new Error("Existencias fuera de rango.");
    return { ...e, stock: e.stock + quantity };
  }
  if (
    !destination.trim() ||
    destination.trim().length > 120 ||
    destination.trim() === e.location
  )
    throw new Error("Indica una ubicación diferente, máximo 120 caracteres.");
  if (quantity !== e.stock)
    throw new Error(
      "El traslado mueve todo el stock disponible de la referencia.",
    );
  return { ...e, location: destination.trim() };
}
