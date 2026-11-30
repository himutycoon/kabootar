// "Works at Infosys" / "Studies at IIT Delhi" for a verified workplace or college badge
export const workLabel = (work) => (work?.org ? `${work.kind === 'education' ? 'Studies at' : 'Works at'} ${work.org}` : '');
