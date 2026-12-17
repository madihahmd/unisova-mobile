// Keep in sync with unistay-web/src/data/universities.ts.
export interface Program {
  name: string;
  code: string;
  type: 'Master' | 'Doctoral' | 'Executive' | 'Certificate' | 'Undergraduate';
}

export interface School {
  name: string;
  shortName: string;
  programs: Program[];
}

export type City = 'boston' | 'all';

export interface University {
  id: string;
  name: string;
  shortName: string;
  city: City;
  schools: School[];
  lat?: number;
  lng?: number;
}

export const CITIES: Array<{ id: City; name: string; lat: number; lng: number; zoom: number }> = [
  { id: 'boston', name: 'Boston', lat: 42.3601, lng: -71.0589, zoom: 13 },
];

// "All Universities" option for showing all listings across all routes
export const ALL_UNIVERSITIES_OPTION: University = {
  id: 'all',
  name: 'All Universities',
  shortName: 'All',
  city: 'all',
  schools: [],
};

export function getUniversitiesByCity(city: City): University[] {
  if (city === 'all') return universities;
  return universities.filter((u) => u.city === city);
}

export const universities: University[] = [
  {
    id: 'harvard',
    name: 'Harvard University',
    shortName: 'Harvard', city: 'boston',
    lat: 42.3770,
    lng: -71.1167,
    schools: [
      {
        name: 'Harvard Business School',
        shortName: 'HBS',
        programs: [
          { name: 'Master of Business Administration', code: 'MBA', type: 'Master' },
          { name: 'PhD in Business Economics', code: 'PhD', type: 'Doctoral' },
          { name: 'PhD in Organizational Behavior', code: 'PhD', type: 'Doctoral' },
          { name: 'Executive Education Certificates', code: 'Exec Cert', type: 'Executive' },
        ],
      },
      {
        name: 'Harvard Law School',
        shortName: 'HLS',
        programs: [
          { name: 'Juris Doctor', code: 'JD', type: 'Doctoral' },
          { name: 'Master of Laws', code: 'LLM', type: 'Master' },
          { name: 'Doctor of Juridical Science', code: 'SJD', type: 'Doctoral' },
        ],
      },
      {
        name: 'Harvard Kennedy School',
        shortName: 'HKS',
        programs: [
          { name: 'Master in Public Policy', code: 'MPP', type: 'Master' },
          { name: 'Master in Public Administration in International Development', code: 'MPA/ID', type: 'Master' },
          { name: 'Master in Public Administration', code: 'MPA', type: 'Master' },
          { name: 'Mid-Career Master in Public Administration', code: 'MC/MPA', type: 'Executive' },
          { name: 'PhD in Public Policy', code: 'PhD', type: 'Doctoral' },
          { name: 'PhD in Health Policy', code: 'PhD', type: 'Doctoral' },
          { name: 'PhD in Social Policy', code: 'PhD', type: 'Doctoral' },
          { name: 'PhD in Political Economy & Government', code: 'PhD', type: 'Doctoral' },
        ],
      },
      {
        name: 'Harvard Graduate School of Design',
        shortName: 'GSD',
        programs: [
          { name: 'Master of Architecture I', code: 'MArch I', type: 'Master' },
          { name: 'Master of Architecture I AP', code: 'MArch I AP', type: 'Master' },
          { name: 'Master of Architecture II', code: 'MArch II', type: 'Master' },
          { name: 'Master in Landscape Architecture I', code: 'MLA I', type: 'Master' },
          { name: 'Master in Landscape Architecture I AP', code: 'MLA I AP', type: 'Master' },
          { name: 'Master in Landscape Architecture II', code: 'MLA II', type: 'Master' },
          { name: 'Master of Architecture in Urban Design', code: 'MAUD', type: 'Master' },
          { name: 'Master of Landscape Architecture in Urban Design', code: 'MLAUD', type: 'Master' },
          { name: 'Master in Urban Planning', code: 'MUP', type: 'Master' },
          { name: 'Master in Real Estate', code: 'MRE', type: 'Master' },
          { name: 'Master in Design Engineering', code: 'MDE', type: 'Master' },
          { name: 'Master in Design Studies', code: 'MDes', type: 'Master' },
          { name: 'Doctor of Design', code: 'DDes', type: 'Doctoral' },
          { name: 'Doctor of Philosophy', code: 'PhD', type: 'Doctoral' },
        ],
      },
      {
        name: 'Harvard College',
        shortName: 'HC',
        programs: [
          { name: 'Bachelor of Arts', code: 'A.B.', type: 'Undergraduate' },
          { name: 'Bachelor of Science', code: 'S.B.', type: 'Undergraduate' },
        ],
      },
      {
        name: 'Harvard Medical School',
        shortName: 'HMS',
        programs: [
          { name: 'Doctor of Medicine', code: 'M.D.', type: 'Doctoral' },
          { name: 'Master of Biomedical Informatics', code: 'MBI', type: 'Master' },
          { name: 'Master of Bioethics', code: 'MBE', type: 'Master' },
          { name: 'Master of Healthcare Quality and Safety', code: 'MHQS', type: 'Master' },
          { name: 'Master of Medical Sciences in Clinical Investigation', code: 'M.M.Sc.', type: 'Master' },
          { name: 'Master of Medical Sciences in Global Health Delivery', code: 'M.M.Sc.', type: 'Master' },
          { name: 'Master of Medical Sciences in Immunology', code: 'M.M.Sc.', type: 'Master' },
          { name: 'Master of Medical Sciences in Clinical Service Operations', code: 'M.M.Sc.', type: 'Master' },
          { name: 'Master of Science in Media, Medicine, and Health', code: 'M.S.', type: 'Master' },
          { name: 'Master of Medical Sciences in Medical Education', code: 'M.M.Sc.', type: 'Master' },
          { name: 'Ph.D. in Biological and Biomedical Sciences', code: 'PhD', type: 'Doctoral' },
          { name: 'Ph.D. in Neuroscience', code: 'PhD', type: 'Doctoral' },
          { name: 'Ph.D. in Immunology', code: 'PhD', type: 'Doctoral' },
          { name: 'Ph.D. in Virology', code: 'PhD', type: 'Doctoral' },
          { name: 'Ph.D. in Systems Biology', code: 'PhD', type: 'Doctoral' },
          { name: 'Ph.D. in Bioinformatics and Integrative Genomics', code: 'PhD', type: 'Doctoral' },
          { name: 'Ph.D. in Speech and Hearing Bioscience and Technology', code: 'PhD', type: 'Doctoral' },
        ],
      },
      {
        name: 'Harvard Graduate School of Education',
        shortName: 'HGSE',
        programs: [
          { name: 'Master\'s in Education', code: 'Ed.M.', type: 'Master' },
        ],
      },
      {
        name: 'Harvard School of Dental Medicine',
        shortName: 'HSDM',
        programs: [
          { name: 'Doctor of Dental Medicine', code: 'D.M.D.', type: 'Doctoral' },
          { name: 'Doctor of Medical Sciences', code: 'D.M.Sc.', type: 'Doctoral' },
        ],
      },
      {
        name: 'Harvard Kenneth C. Griffin Graduate School of Arts and Sciences',
        shortName: 'GSAS',
        programs: [
          { name: 'Master of Arts', code: 'A.M.', type: 'Master' },
          { name: 'Master of Science', code: 'S.M.', type: 'Master' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'Harvard T.H. Chan School of Public Health',
        shortName: 'HSPH',
        programs: [
          { name: 'Master of Public Health', code: 'M.P.H.', type: 'Master' },
          { name: 'Master of Science', code: 'S.M.', type: 'Master' },
          { name: 'Master in Health Care Management', code: 'M.H.C.M.', type: 'Master' },
          { name: 'Master of Occupational Health', code: 'M.O.H.', type: 'Master' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
          { name: 'Doctor of Public Health', code: 'Dr.P.H.', type: 'Doctoral' },
        ],
      },
      {
        name: 'Harvard Divinity School',
        shortName: 'HDS',
        programs: [
          { name: 'Master of Divinity', code: 'M.Div.', type: 'Master' },
          { name: 'Master of Theological Studies', code: 'M.T.S.', type: 'Master' },
          { name: 'Master of Religion and Public Life', code: 'M.R.P.L.', type: 'Master' },
          { name: 'Master of Theology', code: 'Th.M.', type: 'Master' },
          { name: 'Ph.D. in Religion', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'Harvard John A. Paulson School of Engineering and Applied Sciences',
        shortName: 'SEAS',
        programs: [
          { name: 'Bachelor of Arts', code: 'A.B.', type: 'Undergraduate' },
          { name: 'Bachelor of Science', code: 'S.B.', type: 'Undergraduate' },
          { name: 'Master of Science', code: 'S.M.', type: 'Master' },
          { name: 'Master of Engineering', code: 'M.E.', type: 'Master' },
          { name: 'Master in Computational Science and Engineering', code: 'CSE', type: 'Master' },
          { name: 'Ph.D. in Applied Mathematics', code: 'Ph.D.', type: 'Doctoral' },
          { name: 'Ph.D. in Applied Physics', code: 'Ph.D.', type: 'Doctoral' },
          { name: 'Ph.D. in Computer Science', code: 'Ph.D.', type: 'Doctoral' },
          { name: 'Ph.D. in Engineering Sciences', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'Radcliffe Institute for Advanced Study',
        shortName: 'Radcliffe',
        programs: [
          { name: 'Radcliffe Fellowship Programs', code: 'Fellowship', type: 'Certificate' },
        ],
      },
    ],
  },
  {
    id: 'mit',
    name: 'Massachusetts Institute of Technology',
    shortName: 'MIT', city: 'boston',
    lat: 42.3601,
    lng: -71.0942,
    schools: [
      {
        name: 'School of Architecture and Planning',
        shortName: 'SA+P',
        programs: [
          { name: 'Undergraduate Degrees', code: 'S.B.', type: 'Undergraduate' },
          { name: 'Master of Architecture', code: 'M.Arch', type: 'Master' },
          { name: 'Master in City Planning', code: 'M.C.P.', type: 'Master' },
          { name: 'Master of Science in Architecture Studies', code: 'S.M.Arch.S.', type: 'Master' },
          { name: 'Master of Science in Art, Culture and Technology', code: 'S.M.A.C.T.', type: 'Master' },
          { name: 'Master of Science in Media Arts and Sciences', code: 'S.M.', type: 'Master' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
          { name: 'Doctor of Science', code: 'Sc.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'School of Engineering',
        shortName: 'Engineering',
        programs: [
          { name: 'Undergraduate Degrees', code: 'S.B.', type: 'Undergraduate' },
          { name: 'Master of Engineering', code: 'M.Eng.', type: 'Master' },
          { name: 'Master of Science in Aeronautics and Astronautics', code: 'S.M.', type: 'Master' },
          { name: 'Master of Science in Nuclear Science and Engineering', code: 'S.M.', type: 'Master' },
          { name: 'Master of Science in Transportation', code: 'S.M.', type: 'Master' },
          { name: 'Master of Engineering in Manufacturing', code: 'M.Eng.', type: 'Master' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
          { name: 'Doctor of Science', code: 'Sc.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'School of Humanities, Arts, and Social Sciences',
        shortName: 'SHASS',
        programs: [
          { name: 'Undergraduate Degrees', code: 'S.B.', type: 'Undergraduate' },
          { name: 'Ph.D. in Economics', code: 'Ph.D.', type: 'Doctoral' },
          { name: 'Ph.D. in Political Science', code: 'Ph.D.', type: 'Doctoral' },
          { name: 'Ph.D. in Linguistics', code: 'Ph.D.', type: 'Doctoral' },
          { name: 'Ph.D. in Philosophy', code: 'Ph.D.', type: 'Doctoral' },
          { name: 'Ph.D. in History, Anthropology, and Science, Technology, and Society', code: 'Ph.D.', type: 'Doctoral' },
          { name: 'Ph.D. in Comparative Media Studies', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'MIT Sloan School of Management',
        shortName: 'Sloan',
        programs: [
          { name: 'Undergraduate Degrees', code: 'S.B.', type: 'Undergraduate' },
          { name: 'Master of Business Administration', code: 'M.B.A.', type: 'Master' },
          { name: 'Master of Finance', code: 'M.Fin.', type: 'Master' },
          { name: 'Master of Business Analytics', code: 'M.B.An.', type: 'Master' },
          { name: 'Executive MBA', code: 'E.M.B.A.', type: 'Executive' },
          { name: 'Leaders for Global Operations', code: 'LGO', type: 'Master' },
          { name: 'Master of Science in Management Studies', code: 'S.M.', type: 'Master' },
          { name: 'Ph.D. in Management', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'School of Science',
        shortName: 'Science',
        programs: [
          { name: 'Undergraduate Degrees', code: 'S.B.', type: 'Undergraduate' },
          { name: 'Master of Science', code: 'S.M.', type: 'Master' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
          { name: 'Doctor of Science', code: 'Sc.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'MIT Schwarzman College of Computing',
        shortName: 'Computing',
        programs: [
          { name: 'Undergraduate Degrees', code: 'S.B.', type: 'Undergraduate' },
          { name: 'Master of Engineering in Computer Science and Molecular Biology', code: 'M.Eng.', type: 'Master' },
          { name: 'Master of Science in Electrical Engineering and Computer Science', code: 'S.M.', type: 'Master' },
          { name: 'Ph.D. in Electrical Engineering and Computer Science', code: 'Ph.D.', type: 'Doctoral' },
          { name: 'Ph.D. in Computational Science and Engineering', code: 'Ph.D.', type: 'Doctoral' },
          { name: 'Ph.D. in Social and Engineering Systems', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
    ],
  },
  {
    id: 'northeastern',
    name: 'Northeastern University',
    shortName: 'Northeastern', city: 'boston',
    lat: 42.3398,
    lng: -71.0892,
    schools: [
      {
        name: 'College of Arts, Media and Design',
        shortName: 'CAMD',
        programs: [
          { name: 'Bachelor of Arts', code: 'B.A.', type: 'Undergraduate' },
          { name: 'Bachelor of Science', code: 'B.S.', type: 'Undergraduate' },
          { name: 'Bachelor of Fine Arts', code: 'B.F.A.', type: 'Undergraduate' },
          { name: 'Master of Arts', code: 'M.A.', type: 'Master' },
          { name: 'Master of Science', code: 'M.S.', type: 'Master' },
          { name: 'Master of Fine Arts', code: 'M.F.A.', type: 'Master' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'College of Social Sciences and Humanities',
        shortName: 'CSSH',
        programs: [
          { name: 'Bachelor of Arts', code: 'B.A.', type: 'Undergraduate' },
          { name: 'Bachelor of Science', code: 'B.S.', type: 'Undergraduate' },
          { name: 'Master of Arts', code: 'M.A.', type: 'Master' },
          { name: 'Master of Science', code: 'M.S.', type: 'Master' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'College of Science',
        shortName: 'COS',
        programs: [
          { name: 'Bachelor of Science', code: 'B.S.', type: 'Undergraduate' },
          { name: 'Master of Science', code: 'M.S.', type: 'Master' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'College of Engineering',
        shortName: 'COE',
        programs: [
          { name: 'Bachelor of Science', code: 'B.S.', type: 'Undergraduate' },
          { name: 'Master of Science', code: 'M.S.', type: 'Master' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'D\'Amore-McKim School of Business',
        shortName: 'DMSB',
        programs: [
          { name: 'Bachelor of Science in Business Administration', code: 'B.S.B.A.', type: 'Undergraduate' },
          { name: 'Master of Business Administration', code: 'M.B.A.', type: 'Master' },
          { name: 'Master of Science', code: 'M.S.', type: 'Master' },
          { name: 'Executive MBA', code: 'E.M.B.A.', type: 'Executive' },
        ],
      },
      {
        name: 'Bouvé College of Health Sciences',
        shortName: 'Bouvé',
        programs: [
          { name: 'Bachelor of Science', code: 'B.S.', type: 'Undergraduate' },
          { name: 'Master of Science', code: 'M.S.', type: 'Master' },
          { name: 'Master of Public Health', code: 'M.P.H.', type: 'Master' },
          { name: 'Doctor of Physical Therapy', code: 'D.P.T.', type: 'Doctoral' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'Khoury College of Computer Sciences',
        shortName: 'Khoury',
        programs: [
          { name: 'Bachelor of Science in Computer Science', code: 'B.S.', type: 'Undergraduate' },
          { name: 'Bachelor of Science in Data Science', code: 'B.S.', type: 'Undergraduate' },
          { name: 'Bachelor of Science in Cybersecurity', code: 'B.S.', type: 'Undergraduate' },
          { name: 'Master of Science in Computer Science', code: 'M.S.C.S.', type: 'Master' },
          { name: 'Master of Science in Data Science', code: 'M.S.D.S.', type: 'Master' },
          { name: 'Master of Science in Cybersecurity', code: 'M.S.CY.', type: 'Master' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'School of Law',
        shortName: 'Law',
        programs: [
          { name: 'Juris Doctor', code: 'J.D.', type: 'Doctoral' },
          { name: 'Master of Laws', code: 'LL.M.', type: 'Master' },
          { name: 'Master of Science in Law', code: 'M.S.L.', type: 'Master' },
        ],
      },
      {
        name: 'School of Pharmacy',
        shortName: 'Pharmacy',
        programs: [
          { name: 'Doctor of Pharmacy', code: 'Pharm.D.', type: 'Doctoral' },
          { name: 'Master of Science', code: 'M.S.', type: 'Master' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'College of Professional Studies',
        shortName: 'CPS',
        programs: [
          { name: 'Bachelor of Arts', code: 'B.A.', type: 'Undergraduate' },
          { name: 'Bachelor of Science', code: 'B.S.', type: 'Undergraduate' },
          { name: 'Master of Science', code: 'M.S.', type: 'Master' },
        ],
      },
      {
        name: 'Wheeler School of Education & Human Development',
        shortName: 'Wheeler',
        programs: [
          { name: 'Bachelor of Science', code: 'B.S.', type: 'Undergraduate' },
          { name: 'Master of Education', code: 'M.Ed.', type: 'Master' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
          { name: 'Doctor of Education', code: 'Ed.D.', type: 'Doctoral' },
        ],
      },
    ],
  },
  {
    id: 'bu',
    name: 'Boston University',
    shortName: 'BU', city: 'boston',
    lat: 42.3505,
    lng: -71.1054,
    schools: [
      {
        name: 'College of Arts & Sciences',
        shortName: 'CAS',
        programs: [
          { name: 'Bachelor of Arts', code: 'B.A.', type: 'Undergraduate' },
          { name: 'Bachelor of Science', code: 'B.S.', type: 'Undergraduate' },
          { name: 'Master of Arts', code: 'M.A.', type: 'Master' },
          { name: 'Master of Science', code: 'M.S.', type: 'Master' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'College of Communication',
        shortName: 'COM',
        programs: [
          { name: 'Bachelor of Science', code: 'B.S.', type: 'Undergraduate' },
          { name: 'Master of Science', code: 'M.S.', type: 'Master' },
        ],
      },
      {
        name: 'College of Engineering',
        shortName: 'ENG',
        programs: [
          { name: 'Bachelor of Science', code: 'B.S.', type: 'Undergraduate' },
          { name: 'Master of Science', code: 'M.S.', type: 'Master' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'College of Fine Arts',
        shortName: 'CFA',
        programs: [
          { name: 'Bachelor of Fine Arts', code: 'B.F.A.', type: 'Undergraduate' },
          { name: 'Bachelor of Music', code: 'Mus.B.', type: 'Undergraduate' },
          { name: 'Master of Fine Arts', code: 'M.F.A.', type: 'Master' },
          { name: 'Master of Music', code: 'M.M.', type: 'Master' },
        ],
      },
      {
        name: 'College of General Studies',
        shortName: 'CGS',
        programs: [
          { name: 'Bachelor of Arts', code: 'B.A.', type: 'Undergraduate' },
        ],
      },
      {
        name: 'Faculty of Computing & Data Sciences',
        shortName: 'CDS',
        programs: [
          { name: 'Bachelor of Science', code: 'B.S.', type: 'Undergraduate' },
          { name: 'Master of Science', code: 'M.S.', type: 'Master' },
        ],
      },
      {
        name: 'Frederick S. Pardee School of Global Studies',
        shortName: 'Pardee',
        programs: [
          { name: 'Bachelor of Arts', code: 'B.A.', type: 'Undergraduate' },
          { name: 'Master of Arts in International Relations', code: 'M.A.', type: 'Master' },
          { name: 'Master of Arts in Global Policy', code: 'M.A.', type: 'Master' },
        ],
      },
      {
        name: 'Questrom School of Business',
        shortName: 'Questrom',
        programs: [
          { name: 'Bachelor of Science in Business Administration', code: 'B.S.B.A.', type: 'Undergraduate' },
          { name: 'Master of Business Administration', code: 'M.B.A.', type: 'Master' },
          { name: 'Master of Science', code: 'M.S.', type: 'Master' },
          { name: 'Executive MBA', code: 'E.M.B.A.', type: 'Executive' },
        ],
      },
      {
        name: 'Sargent College of Health & Rehabilitation Sciences',
        shortName: 'Sargent',
        programs: [
          { name: 'Bachelor of Science', code: 'B.S.', type: 'Undergraduate' },
          { name: 'Master of Science', code: 'M.S.', type: 'Master' },
          { name: 'Doctor of Physical Therapy', code: 'D.P.T.', type: 'Doctoral' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'School of Hospitality Administration',
        shortName: 'SHA',
        programs: [
          { name: 'Bachelor of Science', code: 'B.S.', type: 'Undergraduate' },
        ],
      },
      {
        name: 'Wheelock College of Education & Human Development',
        shortName: 'Wheelock',
        programs: [
          { name: 'Bachelor of Science', code: 'B.S.', type: 'Undergraduate' },
          { name: 'Master of Education', code: 'M.Ed.', type: 'Master' },
        ],
      },
      {
        name: 'Metropolitan College',
        shortName: 'MET',
        programs: [
          { name: 'Bachelor of Science', code: 'B.S.', type: 'Undergraduate' },
          { name: 'Master of Science', code: 'M.S.', type: 'Master' },
        ],
      },
      {
        name: 'School of Medicine',
        shortName: 'MED',
        programs: [
          { name: 'Doctor of Medicine', code: 'M.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'School of Dental Medicine',
        shortName: 'SDM',
        programs: [
          { name: 'Doctor of Dental Medicine', code: 'D.M.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'School of Law',
        shortName: 'Law',
        programs: [
          { name: 'Juris Doctor', code: 'J.D.', type: 'Doctoral' },
          { name: 'Master of Laws', code: 'LL.M.', type: 'Master' },
          { name: 'Doctor of Juridical Science', code: 'S.J.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'School of Public Health',
        shortName: 'SPH',
        programs: [
          { name: 'Master of Public Health', code: 'M.P.H.', type: 'Master' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
      {
        name: 'Graduate School of Arts & Sciences',
        shortName: 'GRS',
        programs: [
          { name: 'Master of Arts', code: 'M.A.', type: 'Master' },
          { name: 'Master of Science', code: 'M.S.', type: 'Master' },
          { name: 'Doctor of Philosophy', code: 'Ph.D.', type: 'Doctoral' },
        ],
      },
    ],
  },
];

// Helper functions
export const getUniversityById = (id: string): University | undefined => {
  return universities.find(uni => uni.id === id);
};

export const getSchoolsByUniversity = (universityId: string): School[] => {
  const university = getUniversityById(universityId);
  return university ? university.schools : [];
};

export const getProgramsBySchool = (universityId: string, schoolName: string): Program[] => {
  const schools = getSchoolsByUniversity(universityId);
  const school = schools.find(s => s.name === schoolName || s.shortName === schoolName);
  return school ? school.programs : [];
};

// Map program type to backend programLevel value
const PROGRAM_TYPE_TO_LEVEL: Record<Program['type'], string> = {
  Undergraduate: 'UNDERGRADUATE',
  Master: 'MASTERS',
  Doctoral: 'PHD',
  Executive: 'MASTERS',
  Certificate: 'UNDERGRADUATE',
};

// Given a degree/program name and university+school context, return the programLevel
export const getProgramLevelForDegree = (
  universityId: string,
  schoolName: string,
  degreeName: string
): string | undefined => {
  const programs = getProgramsBySchool(universityId, schoolName);
  const program = programs.find(p => p.name === degreeName);
  if (program) return PROGRAM_TYPE_TO_LEVEL[program.type];

  // Fallback: search all universities for this degree name
  for (const uni of universities) {
    for (const school of uni.schools) {
      const match = school.programs.find(p => p.name === degreeName);
      if (match) return PROGRAM_TYPE_TO_LEVEL[match.type];
    }
  }

  // Last resort: infer from degree name keywords
  const lower = degreeName.toLowerCase();
  if (lower.includes('ph.d') || lower.includes('phd') || lower.includes('doctor')) return 'PHD';
  if (lower.includes('master') || lower.includes('mba') || lower.includes('m.s.') || lower.includes('m.a.') || lower.includes('m.eng')) return 'MASTERS';
  if (lower.includes('bachelor') || lower.includes('b.a.') || lower.includes('b.s.') || lower.includes('b.f.a')) return 'UNDERGRADUATE';

  return undefined;
};