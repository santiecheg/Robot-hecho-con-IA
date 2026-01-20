import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason
} from "@whiskeysockets/baileys"
import qrcode from "qrcode-terminal"
import pino from "pino"

async function iniciarBot() {
  const { state, saveCreds } = await useMultiFileAuthState("auth")

  const sock = makeWASocket({
    logger: pino({ level: "silent" }),
    auth: state,
    printQRInTerminal: false
  })

  // QR manual
  sock.ev.on("connection.update", (update) => {
    const { connection, qr, lastDisconnect } = update

    if (qr) {
      console.log("📱 Escaneá este QR:")
      qrcode.generate(qr, { small: true })
    }

    if (connection === "open") {
      console.log("✅ Bot conectado a WhatsApp")
    }

    if (connection === "close") {
      const reason = lastDisconnect?.error?.output?.statusCode
      console.log("❌ Conexión cerrada:", reason)
      if (reason !== DisconnectReason.loggedOut) {
        console.log("🔄 Reconectando...")
        iniciarBot()
      } else {
        console.log("🚫 Sesión cerrada. Borrá la carpeta auth.")
      }
    }
  })

  // Guardar sesión
  sock.ev.on("creds.update", saveCreds)

  // Leer mensajes
  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return

    const msg = messages[0]
    if (!msg.message) return
    if (msg.key.fromMe) return

    const chat = msg.key.remoteJid
    let texto = ""

    if (msg.message.conversation) {
      texto = msg.message.conversation
    } else if (msg.message.extendedTextMessage?.text) {
      texto = msg.message.extendedTextMessage.text
    }

    console.log("MENSAJE:", texto)

    // Comandos básicos
    if (texto === "!ping") {
      await sock.sendMessage(chat, { text: "pong 🏓" })
    }

    if (texto.toLowerCase() === "hola") {
      await sock.sendMessage(chat, { text: "Hola 😎 ¿En qué te ayudo?" })
    }

    // Menú
    if (texto.toLowerCase() === "!menu") {
      const menuText = `🌿 Menú de Plantas 🌿
1. Regar 🌱
2. Ver información 🌵
3. Salir ❌
4. Enviar foto de planta 📸
Escribí el número de la opción.`
      await sock.sendMessage(chat, { text: menuText })
    }

    // Selección del menú
    if (['1','2','3','4'].includes(texto.trim())) {
      let reply = ''
      switch(texto.trim()) {
        case '1':
          reply = 'Has regado tus plantas 💧'
          break
        case '2':
          reply = 'Aquí está la información de tus plantas 📖'
          break
        case '3':
          reply = '¡Hasta luego! 👋'
          break
        case '4':
          reply = 'Perfecto, enviame la foto de tu planta 📸'
          break
      }
      await sock.sendMessage(chat, { text: reply })
    }

    // Revisar si es una imagen (para opción 4)
    if (msg.message.imageMessage) {
      await sock.sendMessage(chat, { text: '📸 Foto recibida exitosamente!' })
    }
  })
}

iniciarBot()
