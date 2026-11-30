import test from "node:test";
import assert from "node:assert/strict";
import { warehouseChange } from "../src/domain/warehouse";
import { createSeedDatabase, demoUsers } from "../src/data/seed";
const db = createSeedDatabase(),
  admin = demoUsers[0],
  tech = demoUsers[2],
  material = db.equipment.find((e) => e.kind === "CONSUMABLE")!;
test("entrada agrega stock sin mutar la referencia original", () => {
  const original = material.stock;
  assert.equal(
    warehouseChange(material, "ENTRY", 3, "", admin).stock,
    original + 3,
  );
  assert.equal(material.stock, original);
});
test("técnico no ingresa ni traslada material", () => {
  assert.throws(() => warehouseChange(material, "ENTRY", 2, "", tech));
  assert.throws(() =>
    warehouseChange(material, "TRANSFER", material.stock, "Otra bodega", tech),
  );
});
test("traslado no altera stock y exige cantidad completa y ubicación diferente", () => {
  const n = warehouseChange(
    material,
    "TRANSFER",
    material.stock,
    "Bodega secundaria",
    admin,
  );
  assert.equal(n.stock, material.stock);
  assert.equal(n.location, "Bodega secundaria");
  assert.throws(() =>
    warehouseChange(material, "TRANSFER", 1, "Bodega secundaria", admin),
  );
  assert.throws(() =>
    warehouseChange(
      material,
      "TRANSFER",
      material.stock,
      material.location,
      admin,
    ),
  );
});
test("serial existente no admite una nueva entrada y cantidades inválidas se rechazan", () => {
  assert.throws(() => warehouseChange(db.equipment[0], "ENTRY", 1, "", admin));
  for (const n of [0, -1, 1.5, NaN, 1e10])
    assert.throws(() => warehouseChange(material, "ENTRY", n, "", admin));
});
