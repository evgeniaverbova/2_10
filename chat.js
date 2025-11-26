async function sendMessage() {
if (!this.newMessage.trim() || !this.roomId) return
const msg = this.newMessage.trim()
this.newMessage = ''
try {
const res = await fetch(`https://matrix.org/_matrix/client/r0/rooms/${encodeURIComponent(this.roomId)}/send/m.room.message`, {
method: 'POST',
headers: {
'Content-Type': 'application/json',
'Authorization': `Bearer ${this.accessToken}`
},
body: JSON.stringify({ msgtype: 'm.text', body: msg })
})
const data = await res.json()
if (data.event_id) {
this.messages.push({ id: data.event_id, body: msg, sender: this.userId, edited: false })
}
} catch (e) {}
}

async function fetchMessages() {
if (!this.accessToken || !this.roomId) return
try {
const url = this.lastSyncToken
? `https://matrix.org/_matrix/client/r0/sync?since=${this.lastSyncToken}&timeout=30000`
: `https://matrix.org/_matrix/client/r0/sync?timeout=30000`
const res = await fetch(url, {
headers: { 'Authorization': `Bearer ${this.accessToken}` }
})
const data = await res.json()
if (data.next_batch) {
this.lastSyncToken = data.next_batch
if (data.rooms?.join?.[this.roomId]) {
const rd = data.rooms.join[this.roomId]
rd.timeline?.events?.forEach(ev => {
if (ev.type === 'm.room.message' && !this.messages.find(m => m.id === ev.event_id)) {
const newMsg = {
id: ev.event_id,
body: ev.content.body,
sender: ev.sender,
edited: false
}
this.messages.push(newMsg)
if (ev.sender !== this.userId && document.hidden) {
this.showDesktopNotification(ev.sender, ev.content.body)
this.playNotificationSound()
}
}
})
}
}
} catch (e) {}
}

function startEdit(messageId, currentBody) {
this.editMode = messageId
this.editText = currentBody
this.$nextTick(() => {
const textarea = document.querySelector(`[x-show="editMode === '${messageId}'"] textarea`)
if (textarea) textarea.focus()
})
}

function cancelEdit() {
this.editMode = null
this.editText = ''
}

async function saveEdit(messageId) {
if (!this.editText.trim()) return
try {
const res = await fetch(`https://matrix.org/_matrix/client/r0/rooms/${encodeURIComponent(this.roomId)}/send/m.room.message`, {
method: 'POST',
headers: {
'Content-Type': 'application/json',
'Authorization': `Bearer ${this.accessToken}`
},
body: JSON.stringify({
msgtype: 'm.text',
body: this.editText.trim(),
"m.new_content": true,
"m.relates_to": {
rel_type: "m.replace",
event_id: messageId
}
})
})
const data = await res.json()
if (data.event_id) {
const msg = this.messages.find(m => m.id === messageId)
if (msg) {
msg.body = this.editText.trim()
msg.edited = true
}
this.cancelEdit()
} else {
alert('Помилка редагування')
}
} catch (e) {
alert('Помилка: ' + e.message)
}
}

async function deleteMessage(messageId) {
if (!confirm('Видалити повідомлення?')) return
try {
const res = await fetch(`https://matrix.org/_matrix/client/r0/rooms/${encodeURIComponent(this.roomId)}/redact/${messageId}`, {
method: 'POST',
headers: { 'Authorization': `Bearer ${this.accessToken}` }
})
if (res.ok) {
this.messages = this.messages.filter(m => m.id !== messageId)
} else {
const data = await res.json()
alert('Не вдалося видалити: ' + (data.error || ''))
}
} catch (e) {
alert('Помилка: ' + e.message)
}
}

function playNotificationSound() {
const audio = new Audio('./assets/ping.mp3')
audio.volume = 0.5
audio.play().catch(() => {})
}

function showDesktopNotification(sender, body) {
if (Notification.permission !== 'granted') return
const title = sender === this.userId ? 'Ти' : sender.split(':')[0].substring(1)
const options = {
body: body.length > 100 ? body.substring(0, 97) + '...' : body,
tag: 'matrix-chat',
renotify: true
}
const notification = new Notification(title, options)
setTimeout(() => notification.close(), 5000)
notification.onclick = () => {
window.focus()
notification.close()
}
}
