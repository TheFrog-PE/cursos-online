export type BenefitCategory = 'Educación' | 'Eventos' | 'Librerías' | 'Software' | 'Asesorías';

export interface Benefit {
  id: string;
  title: string;
  partner: string;
  category: BenefitCategory;
  discountLabel: string;
  couponCode: string;
  description: string;
  terms: string;
  validUntil: string; // YYYY-MM-DD
  redeemUrl: string;
  status: 'Activo' | 'Pausado';
  featured?: boolean;
  createdAt: string;
}

export interface EventRegistration {
  id: string;
  eventId: number;
  userId: string;
  userName: string;
  userEmail: string;
  registeredAt: string;
}

export const BENEFIT_CATEGORIES: BenefitCategory[] = [
  'Educación',
  'Eventos',
  'Librerías',
  'Software',
  'Asesorías',
];

export const DEFAULT_LEXEDU_URL = 'https://lexedu.pe';

export const initialBenefits: Benefit[] = [
  {
    id: 'ben-1',
    title: '25% OFF en Programas y Diplomados LEXEDU',
    partner: 'Campus LEXEDU',
    category: 'Educación',
    discountLabel: '25% OFF',
    couponCode: 'IPCLEXEDU25',
    description: 'Descuento exclusivo para miembros activos en todos los programas de especialización y diplomados virtuales dentro del campus LEXEDU.',
    terms: 'Válido para matrículas individuales. No acumulable con otras promociones.',
    validUntil: '2026-12-31',
    redeemUrl: 'https://lexedu.pe',
    status: 'Activo',
    featured: true,
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'ben-2',
    title: '20% de Descuento en Colección Jurídica y Compliance',
    partner: 'Gaceta Jurídica',
    category: 'Librerías',
    discountLabel: '20% OFF',
    couponCode: 'IPCGACETA20',
    description: 'Ahorra en textos especializados de derecho corporativo, ISO 37301, protección de datos y prevención de lavado de activos.',
    terms: 'Aplica en tienda online y sede Lima presentando tu código de miembro.',
    validUntil: '2027-01-31',
    redeemUrl: 'https://www.gacetajuridica.com.pe',
    status: 'Activo',
    featured: true,
    createdAt: '2026-12-01T11:00:00.000Z',
  },
  {
    id: 'ben-3',
    title: 'Entrada 2x1 a Congresos y Foros Anuales IPC',
    partner: 'Instituto Peruano de Compliance',
    category: 'Eventos',
    discountLabel: '2x1 VIP',
    couponCode: 'IPCFORO2X1',
    description: 'Invita a un colega de tu equipo legal o de cumplimiento sin costo adicional en nuestros congresos presenciales y transmisiones VIP.',
    terms: 'Sujeto a disponibilidad de aforo. Válido una vez por trimestre.',
    validUntil: '2026-12-30',
    redeemUrl: 'https://ipdcompliance.com',
    status: 'Activo',
    featured: true,
    createdAt: '2026-12-02T09:00:00.000Z',
  },
  {
    id: 'ben-4',
    title: '30% OFF en Licencia Anual de Canal de Denuncias',
    partner: 'EthicLine Cloud',
    category: 'Software',
    discountLabel: '30% OFF',
    couponCode: 'IPCETHIC30',
    description: 'Implementa un canal de denuncias anónimo y encriptado alineado a la Ley N° 30424 con tarifa preferencial para tu organización.',
    terms: 'Válido para el primer año de suscripción en planes PyME y Corporativo.',
    validUntil: '2027-03-15',
    redeemUrl: 'https://ipdcompliance.com',
    status: 'Activo',
    featured: false,
    createdAt: '2026-12-03T14:00:00.000Z',
  },
  {
    id: 'ben-5',
    title: '1ra Sesión de Diagnóstico de Riesgos sin Costo',
    partner: 'Consultoría Corporativa IPC',
    category: 'Asesorías',
    discountLabel: 'GRATIS',
    couponCode: 'IPCDIAG2026',
    description: 'Sesión ejecutiva de 45 minutos con un especialista senior para revisar la madurez de tu Modelo de Prevención.',
    terms: 'Exclusivo para miembros con membresía vigente. Previa reserva de agenda.',
    validUntil: '2026-12-28',
    redeemUrl: 'https://ipdcompliance.com',
    status: 'Activo',
    featured: false,
    createdAt: '2026-12-04T16:00:00.000Z',
  },
];
