import { auth, db } from "./firebase.js";

import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    sendPasswordResetEmail,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js";

import {
    doc,
    setDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";


// ===============================
// ELEMENTOS HTML
// ===============================

const loginForm = document.getElementById("loginForm");

const email = document.getElementById("email");

const password = document.getElementById("password");

const btnCrearCuenta = document.getElementById("btnCrearCuenta");

const btnRecuperar = document.getElementById("btnRecuperar");

const mensaje = document.getElementById("mensaje");


// ===============================
// SI YA INICIÓ SESIÓN
// ===============================

onAuthStateChanged(auth, (user) => {

    if (user) {

        window.location.href = "app.html";

    }

});


// ===============================
// INICIAR SESIÓN
// ===============================

loginForm.addEventListener("submit", async (e) => {

    e.preventDefault();

    mensaje.textContent = "";

    try {

        await signInWithEmailAndPassword(

            auth,

            email.value,

            password.value

        );

        window.location.href = "app.html";

    }

    catch (error) {

        mensaje.style.color = "#ff7676";

        mensaje.textContent = obtenerMensaje(error.code);

    }

});


// ===============================
// CREAR CUENTA
// ===============================

btnCrearCuenta.addEventListener("click", async () => {

    mensaje.textContent = "";

    if (email.value === "" || password.value === "") {

        mensaje.style.color = "#ff7676";

        mensaje.textContent = "Escribe un correo y una contraseña.";

        return;

    }

    try {

        const credenciales = await createUserWithEmailAndPassword(

            auth,

            email.value,

            password.value

        );

        await setDoc(

            doc(db, "usuarios", credenciales.user.uid),

            {

                correo: email.value,

                nivel: 1,

                xp: 0,

                racha: 0,

                aciertos: 0,

                fechaRegistro: serverTimestamp()

            }

        );

        mensaje.style.color = "#00d26a";

        mensaje.textContent = "Cuenta creada correctamente.";

        window.location.href = "app.html";

    }

    catch (error) {

        mensaje.style.color = "#ff6060";

        mensaje.textContent = obtenerMensaje(error.code);

    }

});


// ===============================
// RECUPERAR CONTRASEÑA
// ===============================

btnRecuperar.addEventListener("click", async () => {

    mensaje.textContent = "";

    if (email.value === "") {

        mensaje.style.color = "#ff7676";

        mensaje.textContent = "Primero escribe tu correo.";

        return;

    }

    try {

        await sendPasswordResetEmail(auth, email.value);

        mensaje.style.color = "#00d26a";

        mensaje.textContent =

            "Te enviamos un correo para restablecer la contraseña.";

    }

    catch (error) {

        mensaje.style.color = "#ff6060";

        mensaje.textContent = obtenerMensaje(error.code);

    }

});


// ===============================
// MENSAJES
// ===============================

function obtenerMensaje(codigo) {

    switch (codigo) {

        case "auth/invalid-email":

            return "Correo inválido.";

        case "auth/user-not-found":

            return "Ese usuario no existe.";

        case "auth/wrong-password":

            return "Contraseña incorrecta.";

        case "auth/email-already-in-use":

            return "Ese correo ya está registrado.";

        case "auth/weak-password":

            return "La contraseña debe tener mínimo 6 caracteres.";

        case "auth/too-many-requests":

            return "Demasiados intentos. Intenta más tarde.";

        default:

            return codigo;

    }

}