document.addEventListener("DOMContentLoaded", () => {
  const tabla = document.getElementById("tabla-ventas");
  const API = "http://localhost:3000/ventas";

  // Cargar las ventas desde el servidor
  async function cargarVentas() {
    try {
      const res = await fetch(API);
      const data = await res.json();

      tabla.innerHTML = "";
      data.forEach((v) => {
        const fecha = new Date(v.fecha).toLocaleString();
        const total = parseFloat(v.total).toFixed(2);

        // Si el backend guarda la ruta PDF en v.pdf_path, se mostrará un botón de descarga
        const pdfBtn = v.pdf_path
          ? `<a href="http://localhost:3000/${v.pdf_path}" target="_blank">
               <button class="btn-descargar">📄 Descargar</button>
             </a>`
          : "—";

        tabla.innerHTML += `
          <tr>
            <td>${v.id}</td>
            <td>${v.usuario_id}</td>
            <td>${fecha}</td>
            <td>$${total}</td>
            <td>${pdfBtn}</td>
          </tr>
        `;
      });
    } catch (err) {
      console.error("❌ Error cargando ventas:", err);
    }
  }

  cargarVentas();
});

// Sidebar toggle
function toggleSidebar() {
  const sidebar = document.getElementById("sidebar");
  const content = document.querySelector(".content");
  sidebar.classList.toggle("oculta");
  content.classList.toggle("expandido");
}
