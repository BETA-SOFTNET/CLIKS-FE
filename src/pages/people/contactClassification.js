const classifications = [
    ['all', 'All Contacts'],
    ['supplier', 'Suppliers', 'supplier', 'suppliers'],
    ['customer', 'Customers', 'customer', 'customers'],
    ['family', 'Relatives / Family', 'relative', 'relatives', 'family', 'relatives / family', 'relative / family'],
    ['friend', 'Friends', 'friend', 'friends'],
    ['colleague', 'Colleagues', 'colleague', 'colleagues'],
    ['business', 'Business Partners', 'business', 'business partner', 'business partners'],
];

const roles = new Map(classifications.flatMap(([key, , ...aliases]) =>
    aliases.map(alias => [alias, key])
));

export function contactRole(contact) {
    const role = String(contact.role_type ?? '').trim().toLowerCase().replace(/[_\s-]+/g, ' ').replace(/\s*\/\s*/g, ' / ');
    return roles.get(role);
}

export function classificationOptions(directory) {
    const contacts = directory?.data ?? directory;
    const counts = new Map();
    if (Array.isArray(contacts)) {
        counts.set('all', contacts.length);
        for (const contact of contacts) {
            const key = contactRole(contact);
            if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
        }
    }
    return classifications.map(([value, label]) => ({
        value,
        label: counts.has('all') ? label + ' (' + (counts.get(value) ?? 0) + ')' : label,
    }));
}
