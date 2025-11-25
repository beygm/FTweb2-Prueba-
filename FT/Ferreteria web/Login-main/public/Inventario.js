document.addEventListener("DOMContentLoaded", () => {
  const tabla = document.getElementById("tabla-inventario");
  const form = document.getElementById("productForm");
  const filtroCategoria = document.getElementById("filtro-categoria");
  const API = "http://localhost:3000/inventario";

  // Cargar categorías únicas para el filtro
  async function cargarCategorias() {
    try {
      const res = await fetch(API);
      const data = await res.json();

      // Extrae categorías únicas
      const categoriasUnicas = [...new Set(data.map(p => p.categoria))];
      filtroCategoria.innerHTML = `<option value="todas">Todas</option>`;
      categoriasUnicas.forEach(cat => {
        filtroCategoria.innerHTML += `<option value="${cat}">${cat}</option>`;
      });
    } catch (err) {
      console.error("Error cargando categorías:", err);
    }
  }

  // Cargar productos (opcionalmente filtrados)
  async function cargarProductos(categoriaSeleccionada = "todas") {
    try {
      const res = await fetch(API);
      const data = await res.json();

      // Ordenar productos por categoría
      data.sort((a, b) => a.categoria.localeCompare(b.categoria));

      // Filtrar si se selecciona una categoría
      const productosFiltrados =
        categoriaSeleccionada === "todas"
          ? data
          : data.filter(p => p.categoria === categoriaSeleccionada);

      // Renderizar tabla
      tabla.innerHTML = "";
      productosFiltrados.forEach(p => {
        tabla.innerHTML += `
          <tr>
            <td>${p.id}</td>
            <td>${p.nombre}</td>
            <td>${p.categoria}</td>
            <td>${p.descripcion}</td>
            <td>${p.cantidad}</td>
            <td>$${p.precio_venta}</td>
            <td>$${p.precio_negocio}</td>
            <td>
              <button onclick="editarProducto(${p.id}, '${p.nombre}', '${p.categoria}', '${p.descripcion}', ${p.cantidad}, ${p.precio_venta}, ${p.precio_negocio})">✏️</button>
              <button onclick="eliminarProducto(${p.id})">🗑️</button>
            </td>
          </tr>
        `;
      });
    } catch (err) {
      console.error("Error cargando productos:", err);
    }
  }

  // Detectar cambios en el filtro
  filtroCategoria.addEventListener("change", e => {
    const categoriaSeleccionada = e.target.value;
    cargarProductos(categoriaSeleccionada);
  });

  // Guardar producto (crear o editar)
  form.addEventListener("submit", e => {
    e.preventDefault();
    const id = document.getElementById("id").value;
    const producto = {
      nombre: document.getElementById("nombre").value,
      categoria: document.getElementById("categoria").value,
      descripcion: document.getElementById("descripcion").value,
      cantidad: parseInt(document.getElementById("cantidad").value),
      precio_venta: parseFloat(document.getElementById("precio_venta").value),
      precio_negocio: parseFloat(document.getElementById("precio_negocio").value)
    };

    const metodo = id ? "PUT" : "POST";
    const url = id ? `${API}/${id}` : API;

    fetch(url, {
      method: metodo,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(producto)
    }).then(() => {
      cargarProductos();
      form.reset();
    });
  });

  // Función para editar producto
  window.editarProducto = (id, nombre, categoria, descripcion, cantidad, precio_venta, precio_negocio) => {
    document.getElementById("id").value = id;
    document.getElementById("nombre").value = nombre;
    document.getElementById("categoria").value = categoria;
    document.getElementById("descripcion").value = descripcion;
    document.getElementById("cantidad").value = cantidad;
    document.getElementById("precio_venta").value = precio_venta;
    document.getElementById("precio_negocio").value = precio_negocio;
  };

  // Función para eliminar producto
  window.eliminarProducto = (id) => {
    if (confirm("¿Seguro que quieres eliminar este producto?")) {
      fetch(`${API}/${id}`, { method: "DELETE" }).then(() => cargarProductos());
    }
  };

  // Inicializar
  cargarCategorias();
  cargarProductos();
});

// Sidebar toggle
function toggleSidebar() {
  const sidebar = document.getElementById("sidebar");
  const mainContent = document.querySelector(".main-content");
  sidebar.classList.toggle("oculta");

  if (sidebar.classList.contains("oculta")) {
    mainContent.classList.add("expandido");
  } else {
    mainContent.classList.remove("expandido");
  }
}
