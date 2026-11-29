import net from 'net';
import { Client } from 'ssh2';

const LOCAL_PORT = 27017;
const REMOTE_PORT = 27017;
const SSH_HOST = '103.181.21.153';
const SSH_PORT = 22;
const SSH_USER = 'saravanan';
const SSH_PASS = '86404519';

// Persistent SSH Client with auto-reconnect
let sshConn = null;
let isConnecting = false;

function getSSHConnection(callback) {
  if (sshConn && sshConn._sock && sshConn._sock.writable) {
    return callback(null, sshConn);
  }

  const conn = new Client();
  conn.on('ready', () => {
    sshConn = conn;
    isConnecting = false;
    callback(null, conn);
  });
  conn.on('error', (err) => {
    console.error('SSH Error:', err.message);
    sshConn = null;
    callback(err);
  });
  conn.on('close', () => {
    sshConn = null;
  });

  conn.connect({
    host: SSH_HOST,
    port: SSH_PORT,
    username: SSH_USER,
    password: SSH_PASS,
    readyTimeout: 30000,
    keepaliveInterval: 15000
  });
}

// Start local TCP Server
const server = net.createServer((localSocket) => {
  getSSHConnection((err, conn) => {
    if (err) {
      console.error('Failed to establish SSH connection for incoming client:', err.message);
      localSocket.destroy();
      return;
    }

    conn.forwardOut('127.0.0.1', localSocket.remotePort, '127.0.0.1', REMOTE_PORT, (err, stream) => {
      if (err) {
        console.error('SSH forwardOut failed:', err.message);
        localSocket.destroy();
        return;
      }

      localSocket.pipe(stream);
      stream.pipe(localSocket);

      localSocket.on('error', () => stream.destroy());
      stream.on('error', () => localSocket.destroy());
    });
  });
});

server.listen(LOCAL_PORT, '127.0.0.1', () => {
  console.log(`[SUCCESS] Local MongoDB Tunnel active at mongodb://127.0.0.1:${LOCAL_PORT} -> forwarding to ${SSH_HOST}:${REMOTE_PORT}`);
});
