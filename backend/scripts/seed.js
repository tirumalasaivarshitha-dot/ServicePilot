import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import User from '../models/User.js';
import Ticket from '../models/Ticket.js';
import Counter from '../models/Counter.js';
import KnowledgeArticle from '../models/KnowledgeArticle.js';
import { calculatePriority } from '../services/priorityService.js';
import { calculateSlaDeadline } from '../services/slaService.js';

if (process.env.NODE_ENV === 'production') {
  console.error('Seed script cannot run in production.');
  process.exit(1);
}

async function seed() {
  await connectDatabase();

  await Promise.all([
    Ticket.deleteMany({}),
    KnowledgeArticle.deleteMany({}),
    User.deleteMany({}),
    Counter.deleteMany({}),
  ]);

  const [admin, employee1, employee2, employee3, networkTech, hardwareTech, softwareTech] = await User.create([
    { name: 'Admin User', email: 'admin@servicepilot.dev', password: 'Admin123!', role: 'Admin', department: 'IT Operations' },
    { name: 'Aisha Employee', email: 'employee1@servicepilot.dev', password: 'Employee123!', role: 'Employee', department: 'Finance' },
    { name: 'Marco Employee', email: 'employee2@servicepilot.dev', password: 'Employee123!', role: 'Employee', department: 'Human Resources' },
    { name: 'Priya Employee', email: 'employee3@servicepilot.dev', password: 'Employee123!', role: 'Employee', department: 'Marketing' },
    { name: 'Nina Network', email: 'network@servicepilot.dev', password: 'Technician123!', role: 'Technician', department: 'IT Support', specializations: ['Network', 'Cloud Infrastructure'] },
    { name: 'Owen Hardware', email: 'hardware@servicepilot.dev', password: 'Technician123!', role: 'Technician', department: 'IT Support', specializations: ['Hardware', 'Other'] },
    { name: 'Sam Software', email: 'software@servicepilot.dev', password: 'Technician123!', role: 'Technician', department: 'IT Support', specializations: ['Software', 'Access Management'] },
  ]);

  const seedTickets = [
    ['Network outage in finance', 'Users in finance cannot reach the internal application.', 'Network', 'High', 'High', networkTech, 'In Progress'],
    ['Laptop not powering on', 'Employee laptop does not power on after a battery discharge.', 'Hardware', 'High', 'Medium', hardwareTech, 'Assigned'],
    ['Application installation request', 'Marketing requires approved design software installation.', 'Software', 'Medium', 'Low', softwareTech, 'Open'],
    ['Suspicious login alert', 'Multiple failed sign-ins are reported for a cloud account.', 'Security', 'High', 'High', null, 'Open'],
  ];

  for (let index = 0; index < seedTickets.length; index += 1) {
    const [title, description, category, impact, urgency, technician, status] = seedTickets[index];
    const priority = calculatePriority(impact, urgency);
    const createdAt = new Date(Date.now() - (index + 1) * 60 * 60 * 1000);
    await Ticket.create({
      ticketId: `SP-${String(index + 1).padStart(4, '0')}`,
      title,
      description,
      category,
      impact,
      urgency,
      priority,
      status,
      createdBy: [employee1, employee2, employee3][index % 3]._id,
      assignedTechnician: technician?._id || null,
      slaDeadline: calculateSlaDeadline(priority, createdAt),
      createdAt,
      updatedAt: createdAt,
      activityHistory: [
        { action: 'created', details: `Demo ticket created with ${priority} priority`, performedBy: admin._id, createdAt },
      ],
    });
  }
  await Counter.create({ name: 'ticket', sequence: seedTickets.length });

  await KnowledgeArticle.create([
    { title: 'Wi-Fi connectivity troubleshooting', content: 'Restart the adapter, confirm the correct network, forget stale profiles, and verify DHCP or VPN status.', category: 'Network', keywords: ['wifi', 'wireless', 'network', 'connection'], createdBy: admin._id },
    { title: 'VPN connection problems', content: 'Verify internet access, confirm credentials, update the VPN client, and review security prompts.', category: 'Network', keywords: ['vpn', 'remote', 'network'], createdBy: admin._id },
    { title: 'Password reset guidance', content: 'Use the approved identity portal to reset the account password and complete MFA enrollment.', category: 'Access Management', keywords: ['password', 'login', 'account', 'access'], createdBy: admin._id },
    { title: 'Software installation issues', content: 'Confirm license entitlement and application compatibility, then use the approved software portal.', category: 'Software', keywords: ['software', 'install', 'application'], createdBy: admin._id },
  ]);

  console.log('ServicePilot demo data seeded successfully.');
  await disconnectDatabase();
}

seed().catch(async (error) => {
  console.error(`Seed failed: ${error.message}`);
  await mongoose.disconnect();
  process.exit(1);
});
