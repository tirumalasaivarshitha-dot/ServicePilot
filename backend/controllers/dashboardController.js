import Ticket from '../models/Ticket.js';
import User from '../models/User.js';
import KnowledgeArticle from '../models/KnowledgeArticle.js';

export async function getEmployeeDashboard(req, res, next) {
  try {
    const now = new Date();
    const createdBy = req.user._id;
    const scope = { createdBy };
    const unresolved = { status: { $nin: ['Resolved', 'Closed', 'Revoked'] } };
    const upcomingLimit = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const [
      totalTickets,
      openTickets,
      pendingTickets,
      inProgressTickets,
      resolvedTickets,
      revokedTickets,
      overdueTickets,
      recentTickets,
      upcomingDeadlines,
      statusDistribution,
    ] = await Promise.all([
      Ticket.countDocuments(scope),
      Ticket.countDocuments({ ...scope, status: 'Open' }),
      Ticket.countDocuments({ ...scope, status: { $in: ['Open', 'Assigned'] } }),
      Ticket.countDocuments({ ...scope, status: 'In Progress' }),
      Ticket.countDocuments({ ...scope, status: { $in: ['Resolved', 'Closed'] } }),
      Ticket.countDocuments({ ...scope, status: 'Revoked' }),
      Ticket.countDocuments({ ...scope, ...unresolved, slaDeadline: { $lt: now } }),
      Ticket.find(scope)
        .sort({ createdAt: -1 })
        .limit(8)
        .populate('assignedTechnician', 'name specializations'),
      Ticket.find({
        ...scope,
        ...unresolved,
        slaDeadline: { $gte: now, $lte: upcomingLimit },
      })
        .sort({ slaDeadline: 1 })
        .limit(5)
        .populate('assignedTechnician', 'name'),
      Ticket.aggregate([
        { $match: scope },
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const recentActivity = recentTickets
      .flatMap((ticket) => (ticket.activityHistory || []).map((activity) => ({
        ...activity.toObject(),
        ticketId: ticket.ticketId,
        ticketTitle: ticket.title,
        ticketObjectId: ticket._id,
      })))
      .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))
      .slice(0, 6);

    const categories = [...new Set(recentTickets.map((ticket) => ticket.category))];
    const recommendedArticles = await KnowledgeArticle.find(
      categories.length ? { category: { $in: categories } } : {},
    ).sort({ updatedAt: -1 }).limit(3).select('title category content');

    res.status(200).json({
      success: true,
      data: {
        employee: {
          name: req.user.name,
          department: req.user.department,
        },
        counts: {
          total: totalTickets,
          open: openTickets,
          pending: pendingTickets,
          inProgress: inProgressTickets,
          resolved: resolvedTickets,
          revoked: revokedTickets,
          overdue: overdueTickets,
        },
        statusDistribution,
        recentTickets,
        recentActivity,
        upcomingDeadlines,
        recommendedArticles,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getDashboardStats(req, res, next) {
  try {
    const now = new Date();
    const trendStart = new Date(now.getFullYear() - 1, now.getMonth(), 1);
    const unresolved = { status: { $nin: ['Resolved', 'Closed', 'Revoked'] } };

    const [
      totalTickets,
      openTickets,
      assignedTickets,
      inProgressTickets,
      resolvedTickets,
      closedTickets,
      criticalTickets,
      overdueTickets,
      activeTechnicians,
      totalEmployees,
      totalTechnicians,
      pendingApprovals,
      resolvedWithDates,
      categoryDistribution,
      priorityDistribution,
      statusDistribution,
      monthlyTicketTrends,
      technicianWorkloads,
      technicianPerformance,
      feedbackAverages,
    ] = await Promise.all([
      Ticket.countDocuments({}),
      Ticket.countDocuments({ status: 'Open' }),
      Ticket.countDocuments({ status: 'Assigned' }),
      Ticket.countDocuments({ status: 'In Progress' }),
      Ticket.countDocuments({ status: 'Resolved' }),
      Ticket.countDocuments({ status: 'Closed' }),
      Ticket.countDocuments({ priority: 'Critical', ...unresolved }),
      Ticket.countDocuments({ ...unresolved, slaDeadline: { $lt: now } }),
      User.countDocuments({
        role: 'Technician',
        active: true,
        $or: [{ status: 'Approved' }, { status: { $exists: false } }],
      }),
      User.countDocuments({
        role: 'Employee',
        active: true,
        $or: [{ status: 'Approved' }, { status: { $exists: false } }],
      }),
      User.countDocuments({
        role: 'Technician',
        active: true,
        $or: [{ status: 'Approved' }, { status: { $exists: false } }],
      }),
      User.countDocuments({ status: 'Pending' }),
      Ticket.find({ resolvedAt: { $ne: null } }).select('createdAt resolvedAt slaDeadline'),
      Ticket.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      Ticket.aggregate([{ $group: { _id: '$priority', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      Ticket.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
      Ticket.aggregate([
        { $match: { createdAt: { $gte: trendStart } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Ticket.aggregate([
        { $match: { assignedTechnician: { $ne: null }, status: { $nin: ['Resolved', 'Closed', 'Revoked'] } } },
        { $group: { _id: '$assignedTechnician', unresolved: { $sum: 1 } } },
        { $sort: { unresolved: -1 } },
      ]),
      Ticket.aggregate([
        { $match: { assignedTechnician: { $ne: null }, resolvedAt: { $ne: null } } },
        { $group: {
          _id: '$assignedTechnician',
          resolvedTickets: { $sum: 1 },
          averageResolutionMinutes: { $avg: { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 60000] } },
          averageRating: { $avg: '$feedbackRating' },
          ratedTickets: { $sum: { $cond: [{ $ne: ['$feedbackRating', null] }, 1, 0] } },
          slaCompliant: { $sum: { $cond: [{ $lte: ['$resolvedAt', '$slaDeadline'] }, 1, 0] } },
        } },
        { $sort: { resolvedTickets: -1 } },
      ]),
      Ticket.aggregate([
        { $match: { feedbackRating: { $ne: null } } },
        { $group: {
          _id: null,
          averageRating: { $avg: '$feedbackRating' },
          responseTimeRating: { $avg: '$responseTimeRating' },
          technicalKnowledgeRating: { $avg: '$technicalKnowledgeRating' },
          communicationRating: { $avg: '$communicationRating' },
          solutionQualityRating: { $avg: '$solutionQualityRating' },
          totalFeedback: { $sum: 1 },
        } },
      ]),
    ]);

    let resolutionTotalMinutes = 0;
    let resolutionCount = 0;
    let slaCompliant = 0;
    for (const ticket of resolvedWithDates) {
      const resolutionMinutes = (ticket.resolvedAt.getTime() - ticket.createdAt.getTime()) / 60000;
      resolutionTotalMinutes += resolutionMinutes;
      resolutionCount += 1;
      if (ticket.resolvedAt.getTime() <= ticket.slaDeadline.getTime()) slaCompliant += 1;
    }

    const technicianIds = [...new Set([
      ...technicianWorkloads.map((item) => item._id.toString()),
      ...technicianPerformance.map((item) => item._id.toString()),
    ])];
    const technicianUsers = await User.find({ _id: { $in: technicianIds } }).select('name email');
    const namesById = new Map(technicianUsers.map((user) => [user._id.toString(), user.name]));
    const workloadDistribution = technicianWorkloads.map((item) => ({
      technician: namesById.get(item._id.toString()) || 'Unknown technician',
      unresolved: item.unresolved,
    }));
    const technicianPerformanceSummary = technicianPerformance.map((item) => ({
      technician: namesById.get(item._id.toString()) || 'Unknown technician',
      resolvedTickets: item.resolvedTickets,
      averageResolutionMinutes: Math.round(item.averageResolutionMinutes || 0),
      averageRating: item.averageRating ? Number(item.averageRating.toFixed(2)) : 0,
      ratedTickets: item.ratedTickets,
      slaCompliancePercentage: item.resolvedTickets
        ? Math.round((item.slaCompliant / item.resolvedTickets) * 100)
        : 100,
    }));

    res.status(200).json({
      success: true,
      data: {
        totalTickets,
        openTickets,
        assignedTickets,
        inProgressTickets,
        resolvedTickets,
        closedTickets,
        overdueTickets,
        criticalTickets,
        activeTechnicians,
        totalEmployees,
        totalTechnicians,
        pendingApprovals,
        averageResolutionMinutes: resolutionCount
          ? Math.round(resolutionTotalMinutes / resolutionCount)
          : 0,
        slaCompliancePercentage: resolutionCount
          ? Math.round((slaCompliant / resolutionCount) * 100)
          : 100,
        categoryDistribution,
        priorityDistribution,
        statusDistribution,
        monthlyTicketTrends,
        technicianPerformance: technicianPerformanceSummary,
        technicianWorkloadDistribution: workloadDistribution,
        feedbackAverages: feedbackAverages[0] || {
          averageRating: 0,
          responseTimeRating: 0,
          technicalKnowledgeRating: 0,
          communicationRating: 0,
          solutionQualityRating: 0,
          totalFeedback: 0,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getTechnicianDashboard(req, res, next) {
  try {
    const now = new Date();
    const scope = { assignedTechnician: req.user._id };
    const active = { status: { $nin: ['Resolved', 'Closed', 'Revoked'] } };
    const [totalAssignedTickets, pendingTickets, inProgressTickets, criticalTickets, overdueTickets, resolvedTickets, ratingStats, recentTickets] = await Promise.all([
      Ticket.countDocuments(scope),
      Ticket.countDocuments({ ...scope, status: 'Assigned' }),
      Ticket.countDocuments({ ...scope, status: 'In Progress' }),
      Ticket.countDocuments({ ...scope, ...active, priority: 'Critical' }),
      Ticket.countDocuments({ ...scope, ...active, slaDeadline: { $lt: now } }),
      Ticket.countDocuments({ ...scope, status: { $in: ['Resolved', 'Closed'] } }),
      Ticket.aggregate([
        { $match: { ...scope, feedbackRating: { $ne: null } } },
        { $group: { _id: null, averageRating: { $avg: '$feedbackRating' }, ratingCount: { $sum: 1 } } },
      ]),
      Ticket.find(scope).sort({ updatedAt: -1 }).limit(8).populate('createdBy', 'name department'),
    ]);

    res.status(200).json({
      success: true,
      data: {
        counts: {
          totalAssignedTickets,
          pendingTickets,
          inProgressTickets,
          criticalTickets,
          overdueTickets,
          resolvedTickets,
          averageEmployeeRating: ratingStats[0]?.averageRating
            ? Number(ratingStats[0].averageRating.toFixed(2))
            : 0,
          ratingCount: ratingStats[0]?.ratingCount || 0,
        },
        recentTickets,
      },
    });
  } catch (error) {
    next(error);
  }
}
