import websocket from "@fastify/websocket"
import Fastify from "fastify"

const app = Fastify({ logger: false })
await app.register(websocket)
app.get("/ws", { websocket: true }, (socket) => {
	console.log("WS CONNECTED")
	socket.send(JSON.stringify({ type: "hello" }))
})
await app.listen({ port: 8199, host: "127.0.0.1" })
console.log("up")
