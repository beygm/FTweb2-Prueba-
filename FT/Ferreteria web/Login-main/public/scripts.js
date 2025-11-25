// 🔐 Evento principal de login
document.getElementById("loginForm").addEventListener("submit", async (e) => { 
  e.preventDefault();

  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value.trim();
  const API = "http://localhost:3000";

  try {
    // Enviamos los datos al backend
    const res = await fetch(`${API}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    const data = await res.json();

    if (data.success) {
      // Guardamos usuario en localStorage
      localStorage.setItem("ferreteria_user", JSON.stringify(data.user));

      // ✅ Solo permitir acceso al usuario administrador correcto
      if (username === "ADM-bema" && password === "@528482736362--)z") {
        alert("✅ Bienvenido administrador " + username);
        window.location.href = "inventario.html"; // Redirección al inventario
      } else {
        alert("🚫 Acceso restringido: solo el administrador puede entrar.");
      }
    } else {
      document.getElementById("loginError").innerText = "❌ Usuario o contraseña incorrectos";
    }
  } catch (error) {
    console.error("Error en login:", error);
    document.getElementById("loginError").innerText = "⚠️ Error de conexión con el servidor";
  }
});


// 👁️ Mostrar / Ocultar contraseña
function togglePasswordVisibility() {
  const passwordInput = document.getElementById("password");
  const toggleIcon = document.getElementById("togglePassword");
  if (passwordInput.type === "password") {
    passwordInput.type = "text";
    toggleIcon.classList.remove("fa-eye");
    toggleIcon.classList.add("fa-eye-slash");
  } else {
    passwordInput.type = "password";
    toggleIcon.classList.remove("fa-eye-slash");
    toggleIcon.classList.add("fa-eye");
  }
}
