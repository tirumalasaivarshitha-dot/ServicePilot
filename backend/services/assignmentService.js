import Ticket from '../models/Ticket.js';
import User from '../models/User.js';

export async function assignLeastLoadedTechnician(category) {
  const technicians = await User.find({
    role: 'Technician',
    active: true,
    specializations: category,
    $or: [{ status: 'Approved' }, { status: { $exists: false } }],
  }).sort({ email: 1 });

  if (technicians.length === 0) return null;

  const workload = await Promise.all(
    technicians.map(async (technician) => ({
      technician,
      unresolved: await Ticket.countDocuments({
        assignedTechnician: technician._id,
        status: { $nin: ['Resolved', 'Closed', 'Revoked'] },
      }),
    })),
  );

  workload.sort((left, right) => {
    if (left.unresolved !== right.unresolved) return left.unresolved - right.unresolved;
    return left.technician.email.localeCompare(right.technician.email);
  });

  return workload[0].technician;
}
