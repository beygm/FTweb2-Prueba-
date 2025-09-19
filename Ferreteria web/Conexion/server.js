require("dotenv").config();
const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");
const bodyParser = require("body-parser");
const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
const nodemailer = require("nodemailer");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());

// ---------------------
// CONEXIÓN A MYSQL
// ---------------------
const db = mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
});

db.connect(err => {
  if (err) {
    console.error("❌ Error de conexión:", err);
    return;
  }
  console.log("✅ Conectado a MySQL");
});

// ---------------------
// LOGIN
// ---------------------
app.post("/login", (req, res) => {
  const { username, password } = req.body;
  db.query(
    "SELECT id, username, rol FROM usuarios WHERE username=? AND password=?",
    [username, password],
    (err, result) => {
      if (err) return res.status(500).json({ error: "Error en el servidor" });
      if (result.length > 0) {
        res.json({ success: true, user: result[0] });
      } else {
        res.json({ success: false });
      }
    }
  );
});

// ---------------------
// INVENTARIO
// ---------------------
app.get("/inventario", (req, res) => {
  db.query("SELECT * FROM inventario", (err, results) => {
    if (err) return res.status(500).json({ error: err });
    res.json(results);
  });
});

app.post("/inventario", (req, res) => {
  const { nombre, categoria, descripcion, cantidad, precio_venta, precio_negocio } = req.body;
  db.query(
    "INSERT INTO inventario (nombre, categoria, descripcion, cantidad, precio_venta, precio_negocio) VALUES (?, ?, ?, ?, ?, ?)",
    [nombre, categoria, descripcion, cantidad, precio_venta, precio_negocio],
    (err, result) => {
      if (err) return res.status(500).json({ error: err });
      res.json({ success: true, id: result.insertId });
    }
  );
});

app.put("/inventario/:id", (req, res) => {
  const { id } = req.params;
  const { nombre, categoria, descripcion, cantidad, precio_venta, precio_negocio } = req.body;
  db.query(
    "UPDATE inventario SET nombre=?, categoria=?, descripcion=?, cantidad=?, precio_venta=?, precio_negocio=? WHERE id=?",
    [nombre, categoria, descripcion, cantidad, precio_venta, precio_negocio, id],
    (err) => {
      if (err) return res.status(500).json({ error: err });
      res.json({ success: true });
    }
  );
});

app.delete("/inventario/:id", (req, res) => {
  const { id } = req.params;
  db.query("DELETE FROM inventario WHERE id=?", [id], (err) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ success: true });
  });
});

// ---------------------
// FACTURACIÓN
// ---------------------
app.post("/ventas", (req, res) => {
  const { cliente, productos, email } = req.body;

  // calcular total
  let total = productos.reduce((acc, p) => acc + p.cantidad * p.precio, 0);

  // insertar venta
  db.query("INSERT INTO ventas (usuario_id, total) VALUES (?, ?)", [1, total], (err, result) => {
    if (err) return res.status(500).json({ error: err });

    const ventaId = result.insertId;

    // insertar detalles de venta
    productos.forEach(p => {
      db.query(
        "INSERT INTO detalle_venta (venta_id, producto_id, cantidad, precio_unitario) VALUES (?, ?, ?, ?)",
        [ventaId, p.id, p.cantidad, p.precio]
      );

      // actualizar stock
      db.query("UPDATE inventario SET cantidad = cantidad - ? WHERE id = ?", [p.cantidad, p.id]);
    });

    // generar PDF
    const filePath = path.join(__dirname, "invoices", `factura_${ventaId}.pdf`);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });

    const doc = new PDFDocument();
    doc.pipe(fs.createWriteStream(filePath));

    doc.fontSize(20).text("Factura - Ferretería Los Almendros", { align: "center" });
    doc.moveDown();
    doc.fontSize(12).text(`Cliente: ${cliente}`);
    doc.text(`Fecha: ${new Date().toLocaleString()}`);
    doc.moveDown();

    doc.text("Productos:");
    productos.forEach(p => {
      doc.text(`${p.nombre} - Cantidad: ${p.cantidad} - Precio: $${p.precio} - Subtotal: $${p.cantidad * p.precio}`);
    });

    doc.moveDown();
    doc.text(`TOTAL: $${total}`, { align: "right", bold: true });
    doc.end();

    // enviar correo con PDF adjunto
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    transporter.sendMail({
      from: process.env.SMTP_FROM,
      to: email,
      subject: "Factura de compra - Ferretería Los Almendros",
      text: "Adjuntamos su factura en PDF.",
      attachments: [{ filename: `factura_${ventaId}.pdf`, path: filePath }],
    });

    res.json({ success: true, ventaId, filePath });
  });
});

// ---------------------
// DESCARGAR FACTURA
// ---------------------
app.get("/factura/:id", (req, res) => {
  const { id } = req.params;
  const filePath = path.join(__dirname, "invoices", `factura_${id}.pdf`);
  if (fs.existsSync(filePath)) {
    res.download(filePath);
  } else {
    res.status(404).json({ error: "Factura no encontrada" });
  }
});

// ---------------------
// INICIAR SERVIDOR
// ---------------------
app.listen(PORT, () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
});
