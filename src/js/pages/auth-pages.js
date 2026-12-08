import {
  getCurrentUser,
  getPagePath,
  loginUser,
  registerUser,
  renderNavbar
} from "../shared/auth.js";
import { showMessage } from "../shared/utils.js";

const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const messageEl = document.getElementById("auth-message");

const currentUser = getCurrentUser();
if (currentUser) {
  window.location.href = getPagePath(currentUser.role === "admin" ? "admin.html" : "index.html");
}

renderNavbar(loginForm ? "login" : "register");

if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    showMessage(messageEl, "");

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    try {
      const data = await loginUser(email, password);
      window.location.href = getPagePath(data.user.role === "admin" ? "admin.html" : "index.html");
    } catch (err) {
      showMessage(messageEl, err.message || "Invalid email or password.", "error");
    }
  });
}

if (registerForm) {
  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    showMessage(messageEl, "");

    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    if (!name || !email || password.length < 6) {
      showMessage(messageEl, "Please fill all fields (password min 6 characters).", "error");
      return;
    }

    try {
      await registerUser(name, email, password);
      window.location.href = getPagePath("index.html");
    } catch (err) {
      showMessage(messageEl, err.message || "Registration failed.", "error");
    }
  });
}
