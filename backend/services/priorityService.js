const priorityMatrix = {
  High: { High: 'Critical', Medium: 'High', Low: 'Medium' },
  Medium: { High: 'High', Medium: 'Medium', Low: 'Low' },
  Low: { High: 'Medium', Medium: 'Low', Low: 'Low' },
};

export function calculatePriority(impact, urgency) {
  const validImpacts = ['High', 'Medium', 'Low'];
  const validUrgencies = ['High', 'Medium', 'Low'];

  if (!validImpacts.includes(impact) || !validUrgencies.includes(urgency)) {
    throw new Error('Impact and urgency must be High, Medium or Low');
  }

  return priorityMatrix[impact][urgency];
}
