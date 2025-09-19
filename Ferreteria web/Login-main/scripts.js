document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const username = document.getElementById("username").value;
  const password = document.getElementById("password").value;

  try {
    const res = await fetch("http://localhost:3000/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });

    const data = await res.json();

    if (data.success) {
      alert("✅ Bienvenido " + data.user.username);

      // Guardar sesión
      localStorage.setItem("usuario", data.user.username);
      localStorage.setItem("rol", data.user.rol);

      if (data.user.rol === "admin") {
        window.location.href = "Inventario.html";
      } else {
        alert("Acceso restringido: solo el administrador puede entrar.");
      }
    } else {
      alert("❌ Usuario o contraseña incorrectos");
    }
  } catch (error) {
    console.error("Error en login:", error);
    alert("No se pudo conectar al servidor");
  }
});
