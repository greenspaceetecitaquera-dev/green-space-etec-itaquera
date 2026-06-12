// firebase-config.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-database.js";

const firebaseConfig = {
    apiKey: "AIzaSyAUeNqpagN-1JmKZ4Y5yOtUovtdVQXrB9c",
    authDomain: "projetotcc-3ace5.firebaseapp.com",
    databaseURL: "https://projetotcc-3ace5-default-rtdb.firebaseio.com",
    projectId: "projetotcc-3ace5",
    storageBucket: "projetotcc-3ace5.firebasestorage.app",
    messagingSenderId: "1022715712496",
    appId: "1:1022715712496:web:6923c5a87a81bddd86c335",
    measurementId: "G-HYCZQT0BS7"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);