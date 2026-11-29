import { Client } from 'ssh2';

const conn = new Client();
conn.on('ready', () => {
  const mongoScript = `
    const orders = db.orders.find().sort({ createdAt: -1 }).toArray();
    const rows = [];
    for (const o of orders) {
      const custName = o.customerName || (o.deliveryAddress && o.deliveryAddress.name) || 'N/A';
      const custMobile = o.customerMobile || (o.deliveryAddress && o.deliveryAddress.phone) || 'N/A';
      const custEmail = o.customerEmail || (o.deliveryAddress && o.deliveryAddress.email) || 'N/A';
      const orderId = o.orderId || o.invoiceNumber || o._id.toString();
      const status = o.status || 'Confirmed';
      const date = o.createdAt ? new Date(o.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'N/A';
      const totalAmount = o.totalAmount || 0;
      
      const items = o.items && o.items.length > 0 ? o.items : [{ productName: 'N/A', price: totalAmount, quantity: 1 }];
      for (const item of items) {
        rows.push({
          orderId,
          customerName: custName,
          customerMobile: custMobile,
          customerEmail: custEmail,
          productName: item.productName || item.name || 'Product',
          productPrice: item.price !== undefined ? item.price : 'N/A',
          quantity: item.quantity || 1,
          totalOrderAmount: totalAmount,
          status,
          date
        });
      }
    }
    print(JSON.stringify(rows, null, 2));
  `;

  const cmd = `docker exec voraeclat-mongodb mongosh voraeclat --quiet --eval "${mongoScript.replace(/\n/g, ' ')}"`;

  conn.exec(cmd, (err, stream) => {
    if (err) throw err;
    let output = '';
    stream.on('data', d => output += d);
    stream.stderr.on('data', d => process.stderr.write(d));
    stream.on('close', (code) => {
      console.log(output);
      conn.end();
      process.exit(code || 0);
    });
  });
}).connect({
  host: '103.181.21.153',
  port: 22,
  username: 'saravanan',
  password: '86404519',
  readyTimeout: 60000
});
