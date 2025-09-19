const API_URL = "http://localhost:3000"; // tu backend Node.js

// Cargar productos al iniciar
document.addEventListener("DOMContentLoaded", cargarInventario);

// Obtener y mostrar inventario
async function cargarInventario() {
  try {
    const res = await fetch(`${API_URL}/inventario`);
    const productos = await res.json();

    const tabla = document.getElementById("tablaInventario");
    tabla.innerHTML = "";

    productos.forEach((p) => {
      tabla.innerHTML += `
        <tr>
          <td>${p.id}</td>
          <td>${p.nombre}</td>
          <td>${p.categoria}</td>
          <td>${p.descripcion || ""}</td>
          <td>${p.cantidad}</td>
          <td>${p.precio_venta}</td>
          <td>${p.precio_negocio}</td>
          <td>
            <button class="btn btn-warning btn-sm" onclick="editarProducto(${
              p.id
            }, '${p.nombre}', '${p.categoria}', '${p.descripcion || ""}', ${
        p.cantidad
      }, ${p.precio_venta}, ${p.precio_negocio})">  Editar</button>
            <button class="btn btn-danger btn-sm" onclick="eliminarProducto(${
              p.id
            })">  Eliminar</button>
          </td>
        </tr>
      `;
    });
  } catch (error) {
    console.error("Error cargando inventario:", error);
  }
}

// Guardar producto
document
  .getElementById("formProducto")
  .addEventListener("submit", async (e) => {
    e.preventDefault();

    const id = document.getElementById("productoId").value;
    const nombre = document.getElementById("nombre").value;
    const categoria = document.getElementById("categoria").value;
    const descripcion = document.getElementById("descripcion").value;
    const cantidad = document.getElementById("cantidad").value;
    const precio_venta = document.getElementById("precio_venta").value;
    const precio_negocio = document.getElementById("precio_negocio").value;

    const producto = {
      nombre,
      categoria,
      descripcion,
      cantidad,
      precio_venta,
      precio_negocio,
    };

    try {
      let res;
      if (id) {
        // Editar
        res = await fetch(`${API_URL}/inventario/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(producto),
        });
      } else {
        // Agregar
        res = await fetch(`${API_URL}/inventario`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(producto),
        });
      }

      if (res.ok) {
        cargarInventario();
        bootstrap.Modal.getInstance(
          document.getElementById("modalProducto")
        ).hide();
        document.getElementById("formProducto").reset();
        document.getElementById("productoId").value = "";
      }
    } catch (error) {
      console.error("Error guardando producto:", error);
    }
  });

// Editar producto
function editarProducto(
  id,
  nombre,
  categoria,
  descripcion,
  cantidad,
  precio_venta,
  precio_negocio
) {
  document.getElementById("productoId").value = id;
  document.getElementById("nombre").value = nombre;
  document.getElementById("categoria").value = categoria;
  document.getElementById("descripcion").value = descripcion;
  document.getElementById("cantidad").value = cantidad;
  document.getElementById("precio_venta").value = precio_venta;
  document.getElementById("precio_negocio").value = precio_negocio;

  document.getElementById("modalTitulo").innerText = "Editar Producto";
  new bootstrap.Modal(document.getElementById("modalProducto")).show();
}

// Nuevo producto
function nuevoProducto() {
  document.getElementById("modalTitulo").innerText = "Agregar Producto";
  document.getElementById("formProducto").reset();
  document.getElementById("productoId").value = "";
}

// Eliminar producto
async function eliminarProducto(id) {
  if (confirm("¿Seguro que deseas eliminar este producto?")) {
    try {
      const res = await fetch(`${API_URL}/inventario/${id}`, {
        method: "DELETE",
      });
      if (res.ok) cargarInventario();
    } catch (error) {
      console.error("Error eliminando producto:", error);
    }
  }
}
let inventario = [];
let productosFactura = [];

// Cargar inventario desde el backend
async function cargarInventario() {
  const res = await fetch("http://localhost:3000/inventario");
  inventario = await res.json();

  const select = document.getElementById("productoSelect");
  select.innerHTML = "";

  inventario.forEach((p) => {
    let option = document.createElement("option");
    option.value = p.id;
    option.textContent = `${p.nombre} - $${p.precio_venta}`;
    option.setAttribute("data-precio", p.precio_venta);
    select.appendChild(option);
  });
}

// Agregar producto a la tabla de factura
function agregarProducto() {
  const select = document.getElementById("productoSelect");
  const id = parseInt(select.value);
  const cantidad = parseInt(document.getElementById("cantidad").value);

  const producto = inventario.find((p) => p.id === id);
  if (!producto || cantidad <= 0) return alert("Seleccione un producto válido");

  const subtotal = cantidad * producto.precio_venta;

  productosFactura.push({
    id: producto.id,
    nombre: producto.nombre,
    cantidad,
    precio: producto.precio_venta,
    subtotal,
  });

  actualizarTabla();
}

// Actualizar tabla de factura
function actualizarTabla() {
  const tbody = document.getElementById("tablaFactura");
  tbody.innerHTML = "";

  let total = 0;
  productosFactura.forEach((p, index) => {
    total += p.subtotal;

    const row = `
      <tr>
        <td>${p.nombre}</td>
        <td>${p.cantidad}</td>
        <td>$${p.precio}</td>
        <td>$${p.subtotal}</td>
        <td>
          <button class="btn btn-danger btn-sm" onclick="eliminarProducto(${index})">🗑️</button>
        </td>
      </tr>
    `;
    tbody.innerHTML += row;
  });

  document.getElementById("total").textContent = total.toFixed(2);
}

// Eliminar producto de la tabla
function eliminarProducto(index) {
  productosFactura.splice(index, 1);
  actualizarTabla();
}

// Generar factura en el backend
async function generarFactura() {
  const cliente = document.getElementById("cliente").value.trim();
  const email = document.getElementById("email").value.trim();

  if (!cliente || !email || productosFactura.length === 0) {
    return alert("Complete todos los datos y agregue al menos un producto");
  }

  const res = await fetch("http://localhost:3000/ventas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cliente, email, productos: productosFactura }),
  });

  const data = await res.json();
  if (data.success) {
    alert("✅ Factura generada y enviada al correo");

    // Descargar factura automáticamente
    window.open(`http://localhost:3000/factura/${data.ventaId}`, "_blank");

    // Reset
    productosFactura = [];
    actualizarTabla();
    document.getElementById("cliente").value = "";
    document.getElementById("email").value = "";
  } else {
    alert("❌ Error al generar la factura");
  }
}

// Inicializar
cargarInventario();
