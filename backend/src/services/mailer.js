const nodemailer = require('nodemailer');
const config = require('../config');

// Without SMTP credentials emails are not sent (jsonTransport only builds the message).
const transport = config.smtp.host
  ? nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    })
  : nodemailer.createTransport({ jsonTransport: true });

async function send({ to, subject, text }) {
  const info = await transport.sendMail({ from: config.mailFrom, to, subject, text });
  if (!config.smtp.host && config.env !== 'test') console.log(`[mail:not-sent] "${subject}" -> ${to}`);
  return info;
}

module.exports = { send };
