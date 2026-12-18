import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import KnowledgeArticle from '../models/KnowledgeArticle.js';
import User from '../models/User.js';

const demoArticles = [
  {
    title: 'Troubleshoot a network connection',
    content: 'Check whether other sites or internal services are reachable, reconnect to the approved Wi-Fi network, and restart the device network adapter. If the issue continues, include your location, device name, and any displayed error when contacting support.',
    category: 'Network',
    keywords: ['network', 'wifi', 'internet', 'connection'],
  },
  {
    title: 'Resolve a VPN connection problem',
    content: 'Confirm that regular internet access works, restart the approved VPN client, and complete any sign-in or multi-factor prompt. Do not share your password or authentication code. If connection still fails, record the client error and the time it occurred.',
    category: 'Network',
    keywords: ['vpn', 'remote access', 'connection'],
  },
  {
    title: 'Reset an account password safely',
    content: 'Use your organization’s approved identity portal to reset a password and follow its multi-factor verification steps. Never send passwords or verification codes to support. If you cannot complete verification, contact the helpdesk through an existing trusted channel.',
    category: 'Access Management',
    keywords: ['password', 'account', 'login', 'access'],
  },
  {
    title: 'Request or troubleshoot software installation',
    content: 'Check the approved software catalog for the application and confirm your device meets its requirements. If installation fails, note the application version and exact error message. Do not install unapproved software or disable endpoint protections.',
    category: 'Software',
    keywords: ['software', 'installation', 'application'],
  },
  {
    title: 'Troubleshoot email synchronization',
    content: 'Check your network connection and service status, then restart the approved mail application. Confirm that your mailbox is not at its storage limit. When contacting support, include the affected device, approximate time, and whether webmail is also affected.',
    category: 'Email and Communication',
    keywords: ['email', 'mail', 'sync', 'communication'],
  },
  {
    title: 'Report a suspicious sign-in or security prompt',
    content: 'Do not approve an unexpected sign-in or multi-factor request. Use your organization’s established security reporting process and include the time and device involved. Do not forward suspicious links or disclose authentication codes.',
    category: 'Security',
    keywords: ['security', 'sign-in', 'multi-factor', 'suspicious'],
  },
];

if (process.env.NODE_ENV === 'production') {
  throw new Error('Knowledge article initialization is disabled in production.');
}

await connectDatabase();
try {
  const author = await User.findOne({ role: 'Admin', active: true }).select('_id');
  if (!author) throw new Error('Create an active administrator account before initializing articles.');

  let insertedCount = 0;
  for (const article of demoArticles) {
    const result = await KnowledgeArticle.updateOne(
      { title: article.title, category: article.category },
      { $setOnInsert: { ...article, createdBy: author._id } },
      { upsert: true },
    );
    insertedCount += result.upsertedCount || 0;
  }
  console.log(`Knowledge article initialization complete; ${insertedCount} new articles added.`);
} finally {
  await disconnectDatabase();
}
