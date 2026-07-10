// ===============================
// IMPORTAR FIREBASE
// ===============================

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.15.0/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";


// ===============================
// CONFIGURACIÓN DE FIREBASE
// ===============================

const firebaseConfig = {

    apiKey: "AIzaSyBFb0X6R4W4ofeYxhWxZFkI4JKTEoebWyA",

    authDomain: "tratamiento-84c4e.firebaseapp.com",

    projectId: "tratamiento-84c4e",

    storageBucket: "tratamiento-84c4e.firebasestorage.app",

    messagingSenderId: "1000068596338",

    appId: "1:1000068596338:web:a559aff1df521eefc138eb"

};


// ===============================
// INICIALIZAR FIREBASE
// ===============================

const app = initializeApp(firebaseConfig);


// ===============================
// EXPORTAR
// ===============================

export const auth = getAuth(app);

export const db = getFirestore(app);