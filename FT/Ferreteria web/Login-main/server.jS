// -------------------- IMPORTS --------------------
const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");
const path = require("path");
const bodyParser = require("body-parser");
const fs = require("fs");
const PDFDocument = require("pdfkit");
// -------------------- CONFIGURACIÓN EXPRESS --------------------
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

//  Configuración CORS (permitir acceso desde tu frontend)
app.use(cors({
  origin: ["http://127.0.0.1:5500", "http://localhost:5500"],
  methods: ["GET", "POST", "PUT", "DELETE"],
  allowedHeaders: ["Content-Type"]
}));

// -------------------- CONEXIÓN A MYSQL --------------------
const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "123456",
  database: "ferreteria_almendros"
});

// Probar conexión
db.connect(err => {
  if (err) {
    console.error("❌ Error de conexión:", err);
    return;
  }
  console.log("✅ Conectado a MySQL (ferreteria_almendros)");
});

// -------------------- RUTAS API --------------------

//  LOGIN SOLO PARA EL ADMINISTRADOR
app.post("/login", (req, res) => {
  const { username, password } = req.body;

  // Solo se permite este usuario
  if (username === "ADM-bema" && password === "@528482736362--)z") {
    return res.json({
      success: true,
      user: { username: "ADM-bema", rol: "admin" }
    });
  }

  // Si no coincide, rechazar acceso
  return res.json({ success: false, message: "Credenciales incorrectas" });
});

//  OBTENER PRODUCTOS
app.get("/inventario", (req, res) => {
  db.query("SELECT * FROM inventario", (err, results) => {
    if (err) return res.status(500).json({ error: "Error en servidor" });
    res.json(results);
  });
});

//  AGREGAR PRODUCTO
app.post("/inventario", (req, res) => {
  const { nombre, categoria, descripcion, cantidad, precio_venta, precio_negocio } = req.body;

  db.query("SELECT * FROM inventario WHERE nombre = ?", [nombre], (err, results) => {
    if (err) return res.status(500).json({ error: "Error en servidor" });

    if (results.length > 0) {
      const nuevoStock = results[0].cantidad + parseInt(cantidad);
      db.query("UPDATE inventario SET cantidad=? WHERE id=?", [nuevoStock, results[0].id], (err2) => {
        if (err2) return res.status(500).json({ error: "Error al actualizar" });
        res.json({ message: "Cantidad actualizada correctamente" });
      });
    } else {
      db.query(
        "INSERT INTO inventario (nombre, categoria, descripcion, cantidad, precio_venta, precio_negocio) VALUES (?, ?, ?, ?, ?, ?)",
        [nombre, categoria, descripcion, cantidad, precio_venta, precio_negocio],
        (err3, result) => {
          if (err3) return res.status(500).json({ error: "Error al insertar" });
          res.json({ message: "Producto agregado correctamente", id: result.insertId });
        }
      );
    }
  });
});

//  EDITAR PRODUCTO
app.put("/inventario/:id", (req, res) => {
  const { id } = req.params;
  const { nombre, categoria, descripcion, cantidad, precio_venta, precio_negocio } = req.body;

  db.query(
    "UPDATE inventario SET nombre=?, categoria=?, descripcion=?, cantidad=?, precio_venta=?, precio_negocio=? WHERE id=?",
    [nombre, categoria, descripcion, cantidad, precio_venta, precio_negocio, id],
    (err) => {
      if (err) return res.status(500).json({ error: "Error en servidor" });
      res.json({ message: "Producto actualizado correctamente" });
    }
  );
});

//  ELIMINAR PRODUCTO
app.delete("/inventario/:id", (req, res) => {
  const { id } = req.params;
  db.query("DELETE FROM inventario WHERE id = ?", [id], (err) => {
    if (err) return res.status(500).json({ error: "Error en servidor" });
    res.json({ message: "Producto eliminado correctamente" });
  });
});

// -------------------- INICIAR SERVIDOR --------------------
app.listen(3000, () => {
  console.log("🚀 Servidor corriendo en http://localhost:3000");
});

//
// -------------------------VENTAS-----------------------------
//
// Obtener ventas
app.post("/ventas", (req, res) => {
  const { cliente, vendedor, fecha, metodo_pago, entidad, productos, total } = req.body;

  const insertVenta = `
    INSERT INTO ventas (cliente, vendedor, fecha, metodo_pago, entidad_transferencia, total)
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  db.query(insertVenta, [cliente, vendedor, fecha, metodo_pago, entidad || null, total], (err, result) => {
    if (err) {
      console.error("❌ Error al insertar venta:", err);
      return res.status(500).json({ error: "Error al insertar venta" });
    }

    const ventaId = result.insertId;

    const insertDetalle = `
      INSERT INTO detalle_venta (venta_id, producto_id, cantidad, precio_unitario, subtotal)
      VALUES ?
    `;

    const valores = productos.map(p => [
      ventaId,
      p.id,
      p.cantidad,
      p.precio,
      p.cantidad * p.precio
    ]);

    db.query(insertDetalle, [valores], async (err2) => {
      if (err2) {
        console.error("❌ Error al insertar detalle:", err2);
        return res.status(500).json({ error: "Error al insertar detalle" });
      }

      // 🔄 Actualizar inventario
      for (const p of productos) {
        db.query("UPDATE inventario SET cantidad = cantidad - ? WHERE id = ?", [p.cantidad, p.id]);
      }

      // 📄 Crear carpeta si no existe
      const dir = path.join(__dirname, "facturas_pdf");
      if (!fs.existsSync(dir)) fs.mkdirSync(dir);

      // 🧾 Generar PDF con PDFKit
      const pdfPath = path.join(dir, `factura_${ventaId}.pdf`);
      const doc = new PDFDocument();
      const stream = fs.createWriteStream(pdfPath);
      doc.pipe(stream);

      doc.fontSize(20).text("FERRETERÍA LOS ALMENDROS", { align: "center" });
      doc.moveDown();
      doc.fontSize(12).text(`Factura N°: ${ventaId}`);
      doc.text(`Cliente: ${cliente}`);
      doc.text(`Vendedor: ${vendedor}`);
      doc.text(`Fecha: ${fecha}`);
      doc.text(`Método de pago: ${metodo_pago}`);
      if (entidad) doc.text(`Entidad: ${entidad}`);
      doc.moveDown();

      doc.text("Productos:", { underline: true });
      productos.forEach(p => {
        doc.text(`- ${p.nombre} | Cant: ${p.cantidad} | $${p.precio} | Subtotal: $${p.cantidad * p.precio}`);
      });

      doc.moveDown();
      doc.fontSize(14).text(`TOTAL: $${total}`, { align: "right", bold: true });

      doc.end();

      stream.on("finish", () => {
        console.log(`✅ PDF guardado en: ${pdfPath}`);
        res.json({ mensaje: "✅ Venta y PDF generados correctamente", ventaId, pdf: `factura_${ventaId}.pdf` });
      });
    });
  });
});

// Función para generar PDF
function generarPDFVenta(id, cliente, vendedor, fecha, metodo, entidad, productos, total) {
  const pdfDir = path.join(__dirname, "facturas_pdf");
  if (!fs.existsSync(pdfDir)) fs.mkdirSync(pdfDir);

  const pdfPath = path.join(pdfDir, `factura_${id}.pdf`);
  const doc = new PDFDocument();

  doc.pipe(fs.createWriteStream(pdfPath));

  doc.fontSize(20).text("Ferretería Los Almendros", { align: "center" });
  doc.moveDown();
  doc.fontSize(14).text(`Factura N°: ${id}`);
  doc.text(`Cliente: ${cliente}`);
  doc.text(`Vendedor: ${vendedor}`);
  doc.text(`Fecha: ${fecha}`);
  doc.text(`Método de pago: ${metodo}`);
  if (metodo === "transferencia") doc.text(`Entidad: ${entidad}`);
  doc.moveDown();

  doc.text("Detalle de productos:");
  productos.forEach(p => {
    doc.text(`- ${p.nombre} | Cant: ${p.cantidad} | $${p.precio.toFixed(2)} | Subtotal: $${(p.cantidad * p.precio).toFixed(2)}`);
  });

  doc.moveDown();
  doc.fontSize(16).text(`Total: $${total.toFixed(2)}`, { align: "right" });
  doc.end();

  console.log(`🧾 Factura PDF generada en: ${pdfPath}`);
}

// -------------------- INICIAR SERVIDOR --------------------
app.listen(3000, () => {
  console.log("🚀 Servidor corriendo en http://localhost:3000");
});