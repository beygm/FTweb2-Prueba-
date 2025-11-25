// facturas.js
document.addEventListener("DOMContentLoaded", () => {
  const API_INVENTARIO = "http://localhost:3000/inventario"; // GET lista productos
  const API_VENTAS = "http://localhost:3000/ventas"; // POST para guardar venta (asegúrate en server)

  const selectProducto = document.getElementById("selectProducto");
  const cantidadProducto = document.getElementById("cantidadProducto");
  const precioProducto = document.getElementById("precioProducto");
  const btnAgregar = document.getElementById("btnAgregar");
  const detalleBody = document.getElementById("detalleBody");
  const totalFacturaEl = document.getElementById("totalFactura");
  const msg = document.getElementById("msg");

  const clienteEl = document.getElementById("cliente");
  const fechaEl = document.getElementById("fecha");
  const vendedorEl = document.getElementById("vendedor");
  const metodoPagoEl = document.getElementById("metodo_pago");
  const entidadContainer = document.getElementById("entidad_container");
  const entidadInput = document.getElementById("entidad_transferencia");

  const btnGenerar = document.getElementById("btnGenerar");
  const btnLimpiar = document.getElementById("btnLimpiar");

  let inventario = []; // lista de productos desde db
  let carrito = []; // items {id, nombre, cantidad, precio}

  // cargar inventario desde el servidor
  async function cargarInventario() {
    try {
      const res = await fetch(API_INVENTARIO);
      if (!res.ok) throw new Error("No se pudo obtener inventario");
      inventario = await res.json();
      poblarSelect();
    } catch (e) {
      console.error(e);
      msg.innerText = "Error cargando inventario. Revisa el servidor.";
    }
  }

  function poblarSelect() {
    selectProducto.innerHTML = "";
    inventario.forEach(p => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = `${p.nombre} — ${p.categoria} (stock: ${p.cantidad})`;
      selectProducto.appendChild(opt);
    });
    // actualizar precio por defecto al cambiar selección
    actualizarPrecioSeleccion();
  }

  function actualizarPrecioSeleccion() {
    const id = parseInt(selectProducto.value);
    const prod = inventario.find(x => x.id === id);
    if (prod) {
      precioProducto.value = parseFloat(prod.precio_venta).toFixed(2);
      cantidadProducto.value = 1;
    } else {
      precioProducto.value = "";
    }
  }

  // calcular totales
  function recalcular() {
    let total = 0;
    detalleBody.innerHTML = "";
    carrito.forEach((item, idx) => {
      const subtotal = item.cantidad * item.precio;
      total += subtotal;
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${escapeHtml(item.nombre)}</td>
        <td>${item.cantidad}</td>
        <td>$${item.precio.toFixed(2)}</td>
        <td>$${subtotal.toFixed(2)}</td>
        <td>
          <button class="btn-edit" data-idx="${idx}">✏️</button>
          <button class="btn-del" data-idx="${idx}">🗑️</button>
        </td>
      `;
      detalleBody.appendChild(tr);
    });
    totalFacturaEl.textContent = `$${total.toFixed(2)}`;
    // listeners para editar / eliminar
    Array.from(document.getElementsByClassName("btn-del")).forEach(b => {
      b.addEventListener("click", (e) => {
        const idx = parseInt(e.currentTarget.dataset.idx);
        carrito.splice(idx, 1);
        recalcular();
      });
    });
    Array.from(document.getElementsByClassName("btn-edit")).forEach(b => {
      b.addEventListener("click", (e) => {
        const idx = parseInt(e.currentTarget.dataset.idx);
        // rellenar formulario con item para editar
        const it = carrito[idx];
        document.getElementById("id").value = it.id; // note: hidden id field not in this form; skip using id field here
        selectProducto.value = it.id;
        cantidadProducto.value = it.cantidad;
        precioProducto.value = it.price || it.precio || it.precio_venta || it.precio;
        // remove the item so when save it will re-add instead of duplicate
        carrito.splice(idx, 1);
        recalcular();
      });
    });
  }

  // escapado simple para evitar XSS en nombres
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (m) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  }

  // agregar al carrito (valida stock)
  btnAgregar.addEventListener("click", (e) => {
    e.preventDefault();
    msg.innerText = "";
    const id = parseInt(selectProducto.value);
    const cantidad = parseInt(cantidadProducto.value) || 0;
    let precio = parseFloat(precioProducto.value) || 0;
    if (!id || cantidad <= 0) {
      msg.innerText = "Selecciona producto y cantidad válida.";
      return;
    }
    const prod = inventario.find(x => x.id === id);
    if (!prod) {
      msg.innerText = "Producto no encontrado en inventario.";
      return;
    }
    // verificar stock: sumamos cantidades si ya está en carrito
    const enCarrito = carrito.find(x => x.id === id);
    const totalSolicitado = cantidad + (enCarrito ? enCarrito.cantidad : 0);
    if (totalSolicitado > prod.cantidad) {
      msg.innerText = `Stock insuficiente. Disponible: ${prod.cantidad} (Ya en carrito: ${enCarrito ? enCarrito.cantidad : 0}).`;
      return;
    }
    // si pasa validación, agregar o actualizar item en carrito
    if (enCarrito) {
      enCarrito.cantidad += cantidad;
      enCarrito.precio = precio;
    } else {
      carrito.push({
        id: prod.id,
        nombre: prod.nombre,
        cantidad,
        precio
      });
    }
    recalcular();
  });

  // cambiar precio cuando se seleccione otro producto
  selectProducto.addEventListener("change", actualizarPrecioSeleccion);

  // metodo de pago: mostrar entidad si es transferencia
  metodoPagoEl.addEventListener("change", () => {
    if (metodoPagoEl.value === "transferencia") {
      entidadContainer.style.display = "block";
    } else {
      entidadContainer.style.display = "none";
      entidadInput.value = "";
    }
  });

  // limpiar todo
  btnLimpiar.addEventListener("click", () => {
    carrito = [];
    recalcular();
    clienteEl.value = "";
    vendedorEl.value = "";
    entidadInput.value = "";
    metodoPagoEl.value = "efectivo";
    entidadContainer.style.display = "none";
    msg.innerText = "";
  });

  // guardar venta en server y generar PDF en cliente
  btnGenerar.addEventListener("click", async () => {
    try {
      msg.innerText = "";
      if (carrito.length === 0) {
        msg.innerText = "Agrega al menos un producto a la factura.";
        return;
      }
      const cliente = clienteEl.value.trim() || "Cliente";
      const fecha = fechaEl.value ? new Date(fechaEl.value).toISOString().slice(0,19).replace('T',' ') : new Date().toISOString().slice(0,19).replace('T',' ');
      const vendedor = vendedorEl.value.trim() || "Sin vendedor";
      const metodo_pago = metodoPagoEl.value;
      const entidad_transferencia = entidadInput.value.trim() || null;
      // total
      const total = carrito.reduce((s, it) => s + it.cantidad * it.precio, 0);

      // preparar payload para guardar en servidor
      const payload = {
        cliente,
        fecha,
        vendedor,
        metodo_pago,
        entidad_transferencia,
        total,
        productos: carrito.map(p => ({ id: p.id, nombre: p.nombre, cantidad: p.cantidad, precio: p.precio }))
      };

      // POST a tu endpoint de ventas
      const res = await fetch(API_VENTAS, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`Error guardando venta: ${txt}`);
      }
      const json = await res.json();

      // json debe venir con { success: true, ventaId: <id> } si tu server lo devuelve
      // Generar PDF con jsPDF
      generarPDFFactura({
        ventaId: json.ventaId || json.id || "N/A",
        cliente,
        fecha,
        vendedor,
        metodo_pago,
        entidad_transferencia,
        total,
        productos: carrito
      });

      // limpiar formulario
      carrito = [];
      recalcular();
      msg.style.color = "green";
      msg.innerText = "Factura guardada correctamente.";
    } catch (err) {
      console.error(err);
      msg.style.color = "#b00";
      msg.innerText = "Error al guardar la factura. Mira la consola.";
    }
  });

  // generar PDF con jsPDF
  function generarPDFFactura({ ventaId, cliente, fecha, vendedor, metodo_pago, entidad_transferencia, total, productos }) {
    // usando jsPDF UMD
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const left = 40;
    let y = 40;
    doc.setFontSize(18);
    doc.text("Factura - Ferretería Los Almendros", left, y);
    y += 30;
    doc.setFontSize(11);
    doc.text(`ID Factura: ${ventaId}`, left, y); doc.text(`Fecha: ${fecha}`, 350, y);
    y += 18;
    doc.text(`Cliente: ${cliente}`, left, y); doc.text(`Vendedor: ${vendedor}`, 350, y);
    y += 18;
    doc.text(`Método pago: ${metodo_pago}${metodo_pago === "transferencia" && entidad_transferencia ? ` (${entidad_transferencia})` : ""}`, left, y);
    y += 20;

    // tabla
    doc.setFontSize(12);
    doc.text("Productos:", left, y);
    y += 12;
    doc.setFontSize(10);
    // encabezados
    doc.text("Producto", left, y);
    doc.text("Cant.", 320, y);
    doc.text("Precio", 380, y);
    doc.text("Subtotal", 460, y);
    y += 10;
    doc.line(left, y, 550, y);
    y += 12;

    productos.forEach(p => {
      const subtotal = p.cantidad * p.precio;
      doc.text(p.nombre, left, y);
      doc.text(String(p.cantidad), 320, y);
      doc.text(`$${p.precio.toFixed(2)}`, 380, y);
      doc.text(`$${subtotal.toFixed(2)}`, 460, y);
      y += 14;
      if (y > 740) { // nueva página si se llena
        doc.addPage();
        y = 40;
      }
    });

    y += 10;
    doc.line(left, y, 550, y);
    y += 18;
    doc.setFontSize(12);
    doc.text(`TOTAL: $${total.toFixed(2)}`, 400, y);

    // descargar automáticamente
    doc.save(`factura_${ventaId}.pdf`);
  }

  // inicial
  cargarInventario();

  // Sidebar toggle (reutilizar función global)
  window.toggleSidebar = function() {
    const sidebar = document.getElementById("sidebar");
    const content = document.querySelector(".content");
    sidebar.classList.toggle("oculta");
    content.classList.toggle("expandido");
  };
});
