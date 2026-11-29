'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Student, SchoolClass, Subject, TimetableSlot } from '@/lib/types';
import {
  CalendarDays,
  Clock,
  MapPin,
  Building2,
  Navigation,
  CheckCircle2,
  Search,
  Filter,
  Printer,
  Sparkles,
  User,
  GraduationCap,
  ChevronRight,
  X,
  Wifi,
  Monitor,
  Video,
  ShieldCheck,
  Layers,
  Compass,
  BookOpen,
  Info,
  Calendar,
  AlertCircle,
  ExternalLink
} from 'lucide-react';

export interface LectureSession {
  id: string;
  dayOfWeek: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';
  startTime: string;
  endTime: string;
  courseCode: string;
  courseKhmer: string;
  courseEnglish: string;
  credits: number;
  lecturerKhmer: string;
  lecturerEnglish: string;
  roomCode: string;
  buildingCode: string;
  buildingNameKhmer: string;
  buildingNameEnglish: string;
  floorKhmer: string;
  floorEnglish: string;
  color: string;
  isLab?: boolean;
}

export interface CampusBuilding {
  id: string;
  code: string;
  nameKhmer: string;
  nameEnglish: string;
  badge: string;
  floorsCount: number;
  totalRooms: number;
  locationKhmer: string;
  locationEnglish: string;
  directionsKhmer: string;
  directionsEnglish: string;
  descriptionKhmer: string;
  descriptionEnglish: string;
  amenitiesKhmer: string[];
  amenitiesEnglish: string[];
  officesKhmer: string[];
  officesEnglish: string[];
  rooms: {
    code: string;
    floor: string;
    floorNum: number;
    capacity: number;
    type: 'Hall' | 'Lab' | 'Smart' | 'Amphitheater';
    features: string[];
  }[];
}

export interface StudentScheduleProfile {
  studentId: string;
  admissionNo: string;
  nameKhmer: string;
  nameEnglish: string;
  avatarUrl: string;
  cohort: string;
  majorKhmer: string;
  majorEnglish: string;
  facultyKhmer: string;
  facultyEnglish: string;
  academicYear: string;
  termKhmer: string;
  termEnglish: string;
  advisorKhmer: string;
  advisorEnglish: string;
  totalCredits: number;
  schedule: LectureSession[];
}

const mockBuildings: CampusBuilding[] = [
  {
    id: 'bld-a',
    code: 'BLD-A',
    nameKhmer: 'អគារ A (អគារវិទ្យាសាស្ត្រ & រដ្ឋបាលកណ្តាល)',
    nameEnglish: 'Building A (Main Science & Central Administration)',
    badge: 'អគារ A',
    floorsCount: 4,
    totalRooms: 18,
    locationKhmer: 'បរិវេណកណ្តាល ទល់មុខបណ្ណាល័យសម្តេច ហ៊ុន សែន',
    locationEnglish: 'Central Campus, Facing Hun Sen Central Library',
    directionsKhmer: 'ចូលតាមច្រកទ្វារធំទី ១ (មហាវិថីសហព័ន្ធរុស្ស៊ី) ដើរត្រង់ ៦០ ម៉ែត្រ អគារ A ស្ថិតនៅខាងស្តាំដៃ',
    directionsEnglish: 'Enter through Main Gate 1 (Russian Blvd), walk straight 60m; Building A is on the right hand side.',
    descriptionKhmer: 'អគារប្រវត្តិសាស្ត្រស្នូលនៃវិទ្យាល័យ បំពាក់ដោយសាលបង្រៀន ការិយាល័យនាយក និងមន្ទីរពិសោធន៍រូបវិទ្យា/គីមីវិទ្យា។',
    descriptionEnglish: 'Flagship historic academic hall of High School, featuring classrooms, Principal office, and science laboratories.',
    amenitiesKhmer: ['ម៉ាស៊ីនត្រជាក់គ្រប់បន្ទប់', 'ម៉ាស៊ីនបញ្ចាំងស្លាយ Laser', 'វ៉ាយហ្វាយ Student-WiFi', 'ជណ្តើរយន្ត & ផ្លូវរទេះជនពិការ', 'ប្រព័ន្ធសំឡេងឥតខ្សែ', 'ចំណតយានយន្តម្លប់'],
    amenitiesEnglish: ['All Rooms Air-Conditioned', 'Laser Projectors', 'High-Speed School Wi-Fi', 'Elevator & Wheelchair Access', 'Wireless Microphones', 'Covered Parking Area'],
    officesKhmer: ['ការិយាល័យព្រឹទ្ធបុរសមហាវិទ្យាល័យវិទ្យាសាស្ត្រ (ជាន់ទី ១)', 'ការិយាល័យកិច្ចការនិស្សិត & អន្តរជាតិ (ជាន់ទី ២)', 'ដេប៉ាតឺម៉ង់គណិតវិទ្យា (ជាន់ទី ៣)'],
    officesEnglish: ['Dean of Science Office (1st Floor)', 'Student & International Affairs (2nd Floor)', 'Department of Mathematics (3rd Floor)'],
    rooms: [
      { code: 'Hall-302', floor: 'ជាន់ទី ៣ (Floor 3)', floorNum: 3, capacity: 50, type: 'Hall', features: ['4K Projector', 'AC', 'Dual Microphones', 'High-speed Wi-Fi'] },
      { code: 'Hall-105', floor: 'ជាន់ទី ១ (Floor 1)', floorNum: 1, capacity: 60, type: 'Amphitheater', features: ['Tiered Seating', 'AC', 'Laser Projector', 'Audio System'] },
      { code: 'Hall-201', floor: 'ជាន់ទី ២ (Floor 2)', floorNum: 2, capacity: 45, type: 'Smart', features: ['Smart Board', 'AC', 'Podium', 'Conference Cam'] }
    ]
  },
  {
    id: 'bld-stem',
    code: 'BLD-STEM',
    nameKhmer: 'អគារ STEM (មជ្ឈមណ្ឌលវិស្វកម្ម & នវានុវត្តន៍)',
    nameEnglish: 'STEM Complex (Engineering & Innovation Center)',
    badge: 'អគារ STEM',
    floorsCount: 5,
    totalRooms: 22,
    locationKhmer: 'បរិវេណខាងលិច ជាប់មជ្ឈមណ្ឌលនវានុវត្តន៍បច្ចេកវិទ្យា',
    locationEnglish: 'West Campus, Adjacent to Technology Innovation Hub',
    directionsKhmer: 'ចូលតាមច្រកទ្វារទី ២ បត់ស្តាំតាមផ្លូវម្លប់ឈើ ២០ ម៉ែត្រ អគារកញ្ចក់បៃតងខ្ពស់ ៥ ជាន់',
    directionsEnglish: 'Enter through Gate 2, turn right along shaded walkway for 20m; 5-storey modern glass building.',
    descriptionKhmer: 'មជ្ឈមណ្ឌលសិក្សា និងស្រាវជ្រាវបច្ចេកវិទ្យាទំនើបបំពាក់ Smart Classroom, មន្ទីរពិសោធន៍ IoT, Robotics, Cloud Infrastructure និង Maker Space។',
    descriptionEnglish: 'State-of-the-art technological complex featuring Smart Classrooms, IoT & Robotics Labs, Cloud Infrastructure, and Maker Space.',
    amenitiesKhmer: ['Smart Board អន្តរកម្ម 85 អ៊ីញ', 'ខ្សែកាប្លិ៍អុបទិក Gigabit LAN', 'មន្ទីរពិសោធន៍ Robotics & IoT', 'បន្ទប់ 3D Printing Maker Space', 'ម៉ាស៊ីនត្រជាក់ Inverter Eco', 'ភ្លើងសង្គ្រោះបន្ទាន់ UPS'],
    amenitiesEnglish: ['85-inch Interactive Smartboards', 'Gigabit Fiber LAN to Every Desk', 'Robotics & IoT Laboratory', '3D Printing Maker Space', 'Eco Inverter AC', 'Dedicated UPS Power Backup'],
    officesKhmer: ['ដេប៉ាតឺម៉ង់វិស្វកម្មទូរគមនាគមន៍ & បណ្តាញ (ជាន់ទី ២)', 'មន្ទីរពិសោធន៍ Cloud & Cybersecurity (ជាន់ទី ៣)', 'មជ្ឈមណ្ឌល FabLab / Maker Space (ជាន់ទី ៤)'],
    officesEnglish: ['Telecom & Network Engineering Dept (2nd Floor)', 'Cloud & Cybersecurity Research Lab (3rd Floor)', 'High School STEM Maker Space (4th Floor)'],
    rooms: [
      { code: 'STEM-201', floor: 'ជាន់ទី ២ (Floor 2)', floorNum: 2, capacity: 45, type: 'Smart', features: ['Smart Interactive Display', 'AC', 'Optical LAN', 'Collaboration Pods'] },
      { code: 'STEM-305', floor: 'ជាន់ទី ៣ (Floor 3)', floorNum: 3, capacity: 40, type: 'Lab', features: ['IoT Workbench', 'AC', 'Oscilloscopes', 'Soldering Stations'] },
      { code: 'STEM-402', floor: 'ជាន់ទី ៤ (Floor 4)', floorNum: 4, capacity: 50, type: 'Hall', features: ['Dual Projectors', 'AC', 'Robotics Arena', 'Gigabit Wi-Fi'] }
    ]
  },
  {
    id: 'bld-lab',
    code: 'BLD-LAB',
    nameKhmer: 'អគារមន្ទីរពិសោធន៍កុំព្យូទ័រ (Computer Science & IT Center)',
    nameEnglish: 'Computer Science & IT Center (Building C)',
    badge: 'អគារ Lab',
    floorsCount: 3,
    totalRooms: 8,
    locationKhmer: 'ស្លាបខាងជើងបរិវេណសាលា ជិតអាហារដ្ឋានសិស្ស',
    locationEnglish: 'North Wing Campus, Adjacent to School Cafeteria',
    directionsKhmer: 'ចូលតាមច្រកទ្វារទី ១ ដើរកាត់ខាងស្តាំបណ្ណាល័យ អគារព័ណ៌សខៀវ ២ ជាន់កន្លះ',
    directionsEnglish: 'Enter Gate 1, walk past the library on the right; white & cyan 3-storey building.',
    descriptionKhmer: 'មជ្ឈមណ្ឌលកុំព្យូទ័រធំបំផុតរបស់វិទ្យាល័យ មានកុំព្យូទ័រ Workstation ជាង 120 គ្រឿង បំពាក់សម្រាប់ពិសោធន៍ ICT, Data Science និង Programming។',
    descriptionEnglish: 'High school computing facility with 120+ modern workstations equipped for ICT, Robotics, and Programming.',
    amenitiesKhmer: ['Workstation Core i9 / RTX 4070 (Dual Boot)', 'បន្ទប់កុំព្យូទ័រ Apple M3 Mac Studio', 'ម៉ាស៊ីនត្រជាក់ឧស្សាហកម្ម ២៤/៧', 'ព្រីន & ស្កេនឯកសារឥតគិតថ្លៃសម្រាប់និស្សិត', 'ម៉ាស៊ីនមេ Server NOC ក្នុងអគារ', 'ប្រព័ន្ធការពារមេរោគ Enterprise'],
    amenitiesEnglish: ['Core i9 Workstations with Dedicated GPUs', 'Apple Silicon M3 Mac Studio Lab', 'Industrial 24/7 Climate Control', 'Free Student Print & Scan Station', 'Campus NOC & Server Room', 'Enterprise Network Firewall'],
    officesKhmer: ['ការិយាល័យដេប៉ាតឺម៉ង់វិទ្យាសាស្ត្រកុំព្យូទ័រ (ជាន់ទី ១)', 'មជ្ឈមណ្ឌលព័ត៌មានវិទ្យា & IT Helpdesk (ជាន់ទី ១)', 'មន្ទីរពិសោធន៍ AI & Big Data (ជាន់ទី ២)'],
    officesEnglish: ['Computer Science Dept Office (1st Floor)', 'IT Operations & Helpdesk (1st Floor)', 'AI & Big Data Research Lab (2nd Floor)'],
    rooms: [
      { code: 'Lab-104', floor: 'ជាន់ទី ១ (Floor 1)', floorNum: 1, capacity: 40, type: 'Lab', features: ['40 Workstations', 'Dual Monitors', 'AC', 'Projector', 'Linux/Windows Dual Boot'] },
      { code: 'Lab-208', floor: 'ជាន់ទី ២ (Floor 2)', floorNum: 2, capacity: 35, type: 'Lab', features: ['35 Mac Studios', 'iOS/Android Testing Kits', 'AC', '4K Display'] },
      { code: 'Lab-301', floor: 'ជាន់ទី ៣ (Floor 3)', floorNum: 3, capacity: 45, type: 'Lab', features: ['Cloud Terminals', 'AI Compute Node Access', 'AC', 'Audio System'] }
    ]
  },
  {
    id: 'bld-ifl',
    code: 'BLD-IFL',
    nameKhmer: 'អគារ IFL (វិទ្យាស្ថានភាសាបរទេស - អគារ E)',
    nameEnglish: 'Institute of Foreign Languages (Building E)',
    badge: 'អគារ IFL',
    floorsCount: 3,
    totalRooms: 24,
    locationKhmer: 'បរិវេណវិទ្យាស្ថានភាសាបរទេស IFL (មហាវិថីកម្ពុជាក្រោម ខណ្ឌទួលគោក)',
    locationEnglish: 'IFL Campus, Kampuchea Krom Blvd, Toul Kork District',
    directionsKhmer: 'បរិវេណ IFL ចូលតាមច្រកទ្វារធំ IFL អគារ E ស្ថិតនៅខាងឆ្វេងសាលសន្និសីទធំ',
    directionsEnglish: 'Within IFL Campus, enter main gate; Building E is located to the left of the main auditorium.',
    descriptionKhmer: 'ស្ថាបត្យកម្មល្បីល្បាញដោយលោកបណ្ឌិត វណ្ណ ម៉ូលីវណ្ណ រចនាសម្រាប់ការបណ្តុះបណ្តាលភាសាបរទេស ភាសាវិទ្យា និងការស្រាវជ្រាវទំនាក់ទំនងអន្តរជាតិ។',
    descriptionEnglish: 'Iconic architectural landmark designed by Vann Molyvann, dedicated to foreign languages, linguistics, and international communication.',
    amenitiesKhmer: ['បន្ទប់ស្តាប់ភាសា Multimedia Listening Lab', 'បន្ទប់បកប្រែផ្ទាល់មាត់ Simultaneous Interpretation', 'ម៉ាស៊ីនត្រជាក់គ្រប់បន្ទប់', 'បណ្ណាល័យភាសាបរទេស IFL Library', 'សួនធម្មជាតិម្លប់ត្រជាក់', 'សាលមហោស្រព ២៥០ កៅអី'],
    amenitiesEnglish: ['Multimedia Language Listening Booths', 'Simultaneous Interpretation Suite', 'Fully Air Conditioned', 'IFL Multi-language Library', 'Lush Shaded Courtyard Garden', '250-Seat Conference Auditorium'],
    officesKhmer: ['ដេប៉ាតឺម៉ង់ភាសាអង់គ្លេស DOE (ជាន់ទី ១)', 'ដេប៉ាតឺម៉ង់ភាសាបារាំង & ជប៉ុន (ជាន់ទី ២)', 'ការិយាល័យប្រឹក្សាយោបល់អាហារូបករណ៍ IFL (ជាន់ទី ១)'],
    officesEnglish: ['Department of English DOE (1st Floor)', 'French & Japanese Departments (2nd Floor)', 'IFL International Exchange Advisory (1st Floor)'],
    rooms: [
      { code: 'IFL-E2', floor: 'ជាន់ទី ២ (Floor 2)', floorNum: 2, capacity: 45, type: 'Hall', features: ['Audio Headset Units', 'AC', 'Laser Projector', 'Whiteboard Wall'] },
      { code: 'IFL-E5', floor: 'ជាន់ទី ៣ (Floor 3)', floorNum: 3, capacity: 50, type: 'Hall', features: ['Conference Layout', 'AC', 'Dual Screens', 'Microphones'] },
      { code: 'IFL-Auditorium', floor: 'ជាន់ផ្ទាល់ដី (Ground Floor)', floorNum: 0, capacity: 250, type: 'Amphitheater', features: ['Stage Lighting', 'Audio Mixing Console', 'Central AC'] }
    ]
  },
  {
    id: 'bld-biz',
    code: 'BLD-BIZ',
    nameKhmer: 'អគារពាណិជ្ជកម្ម & សេដ្ឋកិច្ច (Faculty of Business Hall)',
    nameEnglish: 'Faculty of Business & Economics (Building F)',
    badge: 'អគារ Biz',
    floorsCount: 4,
    totalRooms: 16,
    locationKhmer: 'បរិវេណខាងត្បូង ច្រកចូលទី ២ មហាវិថីសហព័ន្ធរុស្ស៊ី',
    locationEnglish: 'South Campus, Gate 2 Russian Federation Blvd',
    directionsKhmer: 'ចូលតាមច្រកទ្វារទី ២ បត់ឆ្វេងភ្លាម អគារពណ៌ទឹកក្រូចខ្ចី ៤ ជាន់',
    directionsEnglish: 'Enter Gate 2, make an immediate left; 4-storey warm beige hall.',
    descriptionKhmer: 'បំពាក់ដោយសាលបង្រៀនបែប Case Study Amphitheater, បន្ទប់ពិភាក្សាធុរកិច្ច និងស្ថានីយត្រាប់ទីផ្សារភាគហ៊ុនជាក់ស្តែង។',
    descriptionEnglish: 'Equipped with tiered Case Study Amphitheaters, corporate discussion pods, and stock market simulation terminals.',
    amenitiesKhmer: ['សាលបង្រៀនបែបជណ្តើរកម្រិតខ្ពស់ (Executive Amphitheater)', 'ទីលានត្រាប់ទីផ្សារមូលបត្រ & ហិរញ្ញវត្ថុ', 'បន្ទប់ពិភាក្សាក្រុម Breakout Pods', 'ម៉ាស៊ីនត្រជាក់ & មីក្រូហ្វូនលើតុនិស្សិត', 'ប្រព័ន្ធបញ្ចាំងស្លាយភ្លោះ Dual Display', 'ចំណតយានយន្តផ្ទាល់ខ្លួន'],
    amenitiesEnglish: ['Executive Tiered Amphitheaters', 'Stock Market Trading Simulation Lab', 'Corporate Breakout Discussion Pods', 'Desk Microphones & AC', 'Dual Display Presentation System', 'Dedicated Vehicle Parking'],
    officesKhmer: ['ការិយាល័យព្រឹទ្ធបុរសមហាវិទ្យាល័យពាណិជ្ជកម្ម (ជាន់ទី ១)', 'ដេប៉ាតឺម៉ង់គណនេយ្យ & ហិរញ្ញវត្ថុ (ជាន់ទី ២)', 'មជ្ឈមណ្ឌលបណ្តុះបណ្តាលថ្នាក់អនុបណ្ឌិត MBA (ជាន់ទី ៣)'],
    officesEnglish: ['Dean of Business Office (1st Floor)', 'Dept of Accounting & Finance (2nd Floor)', 'Executive MBA Training Hub (3rd Floor)'],
    rooms: [
      { code: 'Biz-405', floor: 'ជាន់ទី ៤ (Floor 4)', floorNum: 4, capacity: 50, type: 'Amphitheater', features: ['Executive Tiered Seating', 'Individual Desk Mics', 'AC', 'Dual 4K Displays'] },
      { code: 'Biz-202', floor: 'ជាន់ទី ២ (Floor 2)', floorNum: 2, capacity: 40, type: 'Hall', features: ['Pod Layout', 'Whiteboard per Pod', 'AC', 'Wireless Casting'] },
      { code: 'Biz-101', floor: 'ជាន់ទី ១ (Floor 1)', floorNum: 1, capacity: 75, type: 'Amphitheater', features: ['Large Lecture Theater', 'Professional Audio', 'AC', 'Stage'] }
    ]
  }
];

const mockStudentsList: StudentScheduleProfile[] = [
  {
    studentId: '1',
    admissionNo: 'U-2022-0045',
    nameKhmer: 'សេង តារា',
    nameEnglish: 'Seng Dara',
    avatarUrl: '',
    cohort: 'CS-Y3-M1',
    majorKhmer: 'វិទ្យាសាស្ត្រកុំព្យូទ័រ (B.Sc. Computer Science)',
    majorEnglish: 'Computer Science (B.Sc.)',
    facultyKhmer: 'មហាវិទ្យាល័យវិទ្យាសាស្ត្រ',
    facultyEnglish: 'Faculty of Science',
    academicYear: '2025-2026',
    termKhmer: 'ឆ្នាំទី ៣ - ឆមាសទី ១',
    termEnglish: 'Year 3 - Semester 1',
    advisorKhmer: 'បណ្ឌិត ឡាយ សុវណ្ណ (Dr. Sovann Lay)',
    advisorEnglish: 'Dr. Sovann Lay (Ph.D.)',
    totalCredits: 17,
    schedule: [
      {
        id: 'cs301-m',
        dayOfWeek: 'Mon',
        startTime: '07:30',
        endTime: '09:00',
        courseCode: 'CS301',
        courseKhmer: 'ប្រព័ន្ធគ្រប់គ្រងមូលដ្ឋានទិន្នន័យ (DBMS & SQL)',
        courseEnglish: 'Database Management Systems & SQL',
        credits: 3,
        lecturerKhmer: 'បណ្ឌិត ឡាយ សុវណ្ណ',
        lecturerEnglish: 'Dr. Sovann Lay',
        roomCode: 'Hall-302',
        buildingCode: 'BLD-A',
        buildingNameKhmer: 'អគារ A (អគារវិទ្យាសាស្ត្រ)',
        buildingNameEnglish: 'Building A (Science Hall)',
        floorKhmer: 'ជាន់ទី ៣',
        floorEnglish: '3rd Floor',
        color: 'from-blue-600 to-indigo-600'
      },
      {
        id: 'se401-m',
        dayOfWeek: 'Mon',
        startTime: '13:30',
        endTime: '15:00',
        courseCode: 'SE401',
        courseKhmer: 'វិស្វកម្មសូហ្វវែរ និងស្ថាបត្យកម្មពពក (Cloud Architecture)',
        courseEnglish: 'Software Engineering & Cloud Architecture',
        credits: 4,
        lecturerKhmer: 'បណ្ឌិត ហេង វុទ្ធី',
        lecturerEnglish: 'Dr. Vuthy Heng',
        roomCode: 'STEM-201',
        buildingCode: 'BLD-STEM',
        buildingNameKhmer: 'អគារ STEM (មជ្ឈមណ្ឌលវិស្វកម្ម)',
        buildingNameEnglish: 'STEM Complex',
        floorKhmer: 'ជាន់ទី ២',
        floorEnglish: '2nd Floor',
        color: 'from-emerald-600 to-teal-600'
      },
      {
        id: 'eng201-t',
        dayOfWeek: 'Tue',
        startTime: '07:30',
        endTime: '09:00',
        courseCode: 'ENG201',
        courseKhmer: 'ភាសាអង់គ្លេសសម្រាប់ទំនាក់ទំនងវិជ្ជាជីវៈ & ស្រាវជ្រាវ',
        courseEnglish: 'Professional English & Academic Research',
        credits: 3,
        lecturerKhmer: 'សាស្ត្រាចារ្យ ម៉ម សុភ័ក្ត្រ',
        lecturerEnglish: 'Lecturer Sopheak Mom',
        roomCode: 'IFL-E2',
        buildingCode: 'BLD-IFL',
        buildingNameKhmer: 'អគារ IFL (វិទ្យាស្ថានភាសាបរទេស)',
        buildingNameEnglish: 'IFL Building E',
        floorKhmer: 'ជាន់ទី ២',
        floorEnglish: '2nd Floor',
        color: 'from-purple-600 to-pink-600'
      },
      {
        id: 'cs201-t',
        dayOfWeek: 'Tue',
        startTime: '09:15',
        endTime: '10:45',
        courseCode: 'CS201',
        courseKhmer: 'រចនាសម្ព័ន្ធទិន្នន័យ និងក្បួនដោះស្រាយ (Lab)',
        courseEnglish: 'Data Structures & Algorithms (Lab)',
        credits: 4,
        lecturerKhmer: 'បណ្ឌិត ឡាយ សុវណ្ណ',
        lecturerEnglish: 'Dr. Sovann Lay',
        roomCode: 'Lab-104',
        buildingCode: 'BLD-LAB',
        buildingNameKhmer: 'អគារ Lab កុំព្យូទ័រ (ជាន់ទី ១)',
        buildingNameEnglish: 'Computer Science Lab Center',
        floorKhmer: 'ជាន់ទី ១',
        floorEnglish: '1st Floor',
        color: 'from-amber-600 to-orange-600',
        isLab: true
      },
      {
        id: 'cs301-w',
        dayOfWeek: 'Wed',
        startTime: '07:30',
        endTime: '09:00',
        courseCode: 'CS301',
        courseKhmer: 'ប្រព័ន្ធគ្រប់គ្រងមូលដ្ឋានទិន្នន័យ (Query Optimization)',
        courseEnglish: 'DBMS & Advanced SQL Workshop',
        credits: 3,
        lecturerKhmer: 'បណ្ឌិត ឡាយ សុវណ្ណ',
        lecturerEnglish: 'Dr. Sovann Lay',
        roomCode: 'Hall-302',
        buildingCode: 'BLD-A',
        buildingNameKhmer: 'អគារ A (អគារវិទ្យាសាស្ត្រ)',
        buildingNameEnglish: 'Building A (Science Hall)',
        floorKhmer: 'ជាន់ទី ៣',
        floorEnglish: '3rd Floor',
        color: 'from-blue-600 to-indigo-600'
      },
      {
        id: 'se401-w',
        dayOfWeek: 'Wed',
        startTime: '13:30',
        endTime: '15:00',
        courseCode: 'SE401',
        courseKhmer: 'ស្ថាបត្យកម្ម Microservices & DevOps',
        courseEnglish: 'Microservices & DevOps Lab',
        credits: 4,
        lecturerKhmer: 'បណ្ឌិត ហេង វុទ្ធី',
        lecturerEnglish: 'Dr. Vuthy Heng',
        roomCode: 'STEM-201',
        buildingCode: 'BLD-STEM',
        buildingNameKhmer: 'អគារ STEM (មជ្ឈមណ្ឌលវិស្វកម្ម)',
        buildingNameEnglish: 'STEM Complex',
        floorKhmer: 'ជាន់ទី ២',
        floorEnglish: '2nd Floor',
        color: 'from-emerald-600 to-teal-600'
      },
      {
        id: 'eng201-th',
        dayOfWeek: 'Thu',
        startTime: '07:30',
        endTime: '09:00',
        courseCode: 'ENG201',
        courseKhmer: 'ការធ្វើបទបង្ហាញបច្ចេកវិទ្យា & សរសេរតែងសេចក្តីស្រាវជ្រាវ',
        courseEnglish: 'Technical Presentation & Research Papers',
        credits: 3,
        lecturerKhmer: 'សាស្ត្រាចារ្យ ម៉ម សុភ័ក្ត្រ',
        lecturerEnglish: 'Lecturer Sopheak Mom',
        roomCode: 'IFL-E2',
        buildingCode: 'BLD-IFL',
        buildingNameKhmer: 'អគារ IFL (វិទ្យាស្ថានភាសាបរទេស)',
        buildingNameEnglish: 'IFL Building E',
        floorKhmer: 'ជាន់ទី ២',
        floorEnglish: '2nd Floor',
        color: 'from-purple-600 to-pink-600'
      },
      {
        id: 'cs201-th',
        dayOfWeek: 'Thu',
        startTime: '09:15',
        endTime: '10:45',
        courseCode: 'CS201',
        courseKhmer: 'ក្បួនដោះស្រាយស្មុគស្មាញ & ប្រកួតប្រជែង Coding',
        courseEnglish: 'Advanced Algorithms & Competitive Coding',
        credits: 4,
        lecturerKhmer: 'បណ្ឌិត ឡាយ សុវណ្ណ',
        lecturerEnglish: 'Dr. Sovann Lay',
        roomCode: 'Lab-104',
        buildingCode: 'BLD-LAB',
        buildingNameKhmer: 'អគារ Lab កុំព្យូទ័រ (ជាន់ទី ១)',
        buildingNameEnglish: 'Computer Science Lab Center',
        floorKhmer: 'ជាន់ទី ១',
        floorEnglish: '1st Floor',
        color: 'from-amber-600 to-orange-600',
        isLab: true
      },
      {
        id: 'math101-f',
        dayOfWeek: 'Fri',
        startTime: '07:30',
        endTime: '10:45',
        courseCode: 'MATH101',
        courseKhmer: 'គណិតវិទ្យាវិស្វកម្ម និងរចនាសម្ព័ន្ធដាច់ដោយឡែក (Discrete Math)',
        courseEnglish: 'Engineering Mathematics & Discrete Structures',
        credits: 3,
        lecturerKhmer: 'បណ្ឌិត ហេង វុទ្ធី',
        lecturerEnglish: 'Dr. Vuthy Heng',
        roomCode: 'Hall-105',
        buildingCode: 'BLD-A',
        buildingNameKhmer: 'អគារ A (សាលមហោស្រពជាន់ទី ១)',
        buildingNameEnglish: 'Building A (Amphitheater 1st Floor)',
        floorKhmer: 'ជាន់ទី ១',
        floorEnglish: '1st Floor',
        color: 'from-cyan-600 to-blue-700'
      }
    ]
  },
  {
    studentId: '2',
    admissionNo: 'U-2022-0046',
    nameKhmer: 'រ័ត្ន ធីតា',
    nameEnglish: 'Roth Thida',
    avatarUrl: '',
    cohort: 'CS-Y3-M1',
    majorKhmer: 'វិទ្យាសាស្ត្រកុំព្យូទ័រ (B.Sc. Computer Science)',
    majorEnglish: 'Computer Science (B.Sc.)',
    facultyKhmer: 'មហាវិទ្យាល័យវិទ្យាសាស្ត្រ',
    facultyEnglish: 'Faculty of Science',
    academicYear: '2025-2026',
    termKhmer: 'ឆ្នាំទី ៣ - ឆមាសទី ១',
    termEnglish: 'Year 3 - Semester 1',
    advisorKhmer: 'បណ្ឌិត ឡាយ សុវណ្ណ (Dr. Sovann Lay)',
    advisorEnglish: 'Dr. Sovann Lay (Ph.D.)',
    totalCredits: 17,
    schedule: [] // shares CS-Y3-M1 schedule
  },
  {
    studentId: '3',
    admissionNo: 'U-2023-0102',
    nameKhmer: 'ចាន់ វណ្ណា',
    nameEnglish: 'Chan Vanna',
    avatarUrl: '',
    cohort: 'IT-Y2-A',
    majorKhmer: 'បច្ចេកវិទ្យាព័ត៌មាន (B.Sc. Information Technology)',
    majorEnglish: 'Information Technology (B.Sc.)',
    facultyKhmer: 'មហាវិទ្យាល័យវិស្វកម្ម',
    facultyEnglish: 'Faculty of Engineering',
    academicYear: '2025-2026',
    termKhmer: 'ឆ្នាំទី ២ - ឆមាសទី ១',
    termEnglish: 'Year 2 - Semester 1',
    advisorKhmer: 'បណ្ឌិត ហេង វុទ្ធី (Dr. Vuthy Heng)',
    advisorEnglish: 'Dr. Vuthy Heng (Ph.D.)',
    totalCredits: 16,
    schedule: [
      {
        id: 'net201-m',
        dayOfWeek: 'Mon',
        startTime: '07:30',
        endTime: '09:00',
        courseCode: 'IT201',
        courseKhmer: 'ប្រព័ន្ធបណ្តាញកុំព្យូទ័រ & ពិធីការទំនាក់ទំនង (TCP/IP)',
        courseEnglish: 'Computer Networks & TCP/IP Protocols',
        credits: 3,
        lecturerKhmer: 'បណ្ឌិត ហេង វុទ្ធី',
        lecturerEnglish: 'Dr. Vuthy Heng',
        roomCode: 'STEM-201',
        buildingCode: 'BLD-STEM',
        buildingNameKhmer: 'អគារ STEM (ជាន់ទី ២)',
        buildingNameEnglish: 'STEM Complex (2nd Fl)',
        floorKhmer: 'ជាន់ទី ២',
        floorEnglish: '2nd Floor',
        color: 'from-emerald-600 to-teal-600'
      },
      {
        id: 'web101-t',
        dayOfWeek: 'Tue',
        startTime: '09:15',
        endTime: '10:45',
        courseCode: 'IT105',
        courseKhmer: 'ការអភិវឌ្ឍប្រព័ន្ធវេប & JavaScript Modern',
        courseEnglish: 'Web Systems & Modern Full-Stack',
        credits: 3,
        lecturerKhmer: 'បណ្ឌិត ឡាយ សុវណ្ណ',
        lecturerEnglish: 'Dr. Sovann Lay',
        roomCode: 'Lab-208',
        buildingCode: 'BLD-LAB',
        buildingNameKhmer: 'អគារ Lab កុំព្យូទ័រ (ជាន់ទី ២)',
        buildingNameEnglish: 'Computer Lab Center (2nd Fl)',
        floorKhmer: 'ជាន់ទី ២',
        floorEnglish: '2nd Floor',
        color: 'from-amber-600 to-orange-600',
        isLab: true
      },
      {
        id: 'net201-w',
        dayOfWeek: 'Wed',
        startTime: '07:30',
        endTime: '09:00',
        courseCode: 'IT201',
        courseKhmer: 'ការដំឡើង Firewall & Network Security Lab',
        courseEnglish: 'Network Security Configuration Lab',
        credits: 3,
        lecturerKhmer: 'បណ្ឌិត ហេង វុទ្ធី',
        lecturerEnglish: 'Dr. Vuthy Heng',
        roomCode: 'STEM-201',
        buildingCode: 'BLD-STEM',
        buildingNameKhmer: 'អគារ STEM (ជាន់ទី ២)',
        buildingNameEnglish: 'STEM Complex (2nd Fl)',
        floorKhmer: 'ជាន់ទី ២',
        floorEnglish: '2nd Floor',
        color: 'from-emerald-600 to-teal-600'
      },
      {
        id: 'eng201-th2',
        dayOfWeek: 'Thu',
        startTime: '13:30',
        endTime: '15:00',
        courseCode: 'ENG201',
        courseKhmer: 'ភាសាអង់គ្លេសទំនាក់ទំនងការងារបច្ចេកវិទ្យា',
        courseEnglish: 'Technical English for IT Professionals',
        credits: 3,
        lecturerKhmer: 'សាស្ត្រាចារ្យ ម៉ម សុភ័ក្ត្រ',
        lecturerEnglish: 'Lecturer Sopheak Mom',
        roomCode: 'IFL-E2',
        buildingCode: 'BLD-IFL',
        buildingNameKhmer: 'អគារ IFL (ជាន់ទី ២)',
        buildingNameEnglish: 'IFL Building E',
        floorKhmer: 'ជាន់ទី ២',
        floorEnglish: '2nd Floor',
        color: 'from-purple-600 to-pink-600'
      },
      {
        id: 'math101-f2',
        dayOfWeek: 'Fri',
        startTime: '07:30',
        endTime: '10:45',
        courseCode: 'MATH101',
        courseKhmer: 'គណិតវិទ្យាអនុវត្ត និងពិជគណិតលីនេអ៊ែរ',
        courseEnglish: 'Calculus & Linear Algebra',
        credits: 3,
        lecturerKhmer: 'បណ្ឌិត ហេង វុទ្ធី',
        lecturerEnglish: 'Dr. Vuthy Heng',
        roomCode: 'Hall-105',
        buildingCode: 'BLD-A',
        buildingNameKhmer: 'អគារ A (ជាន់ទី ១)',
        buildingNameEnglish: 'Building A (1st Fl)',
        floorKhmer: 'ជាន់ទី ១',
        floorEnglish: '1st Floor',
        color: 'from-cyan-600 to-blue-700'
      }
    ]
  },
  {
    studentId: '4',
    admissionNo: 'U-2021-0018',
    nameKhmer: 'សុខ ចិន្តា',
    nameEnglish: 'Sok Chenda',
    avatarUrl: '',
    cohort: 'BA-Y4-Grad',
    majorKhmer: 'គ្រប់គ្រងពាណិជ្ជកម្ម (B.B.A. Business Administration)',
    majorEnglish: 'Business Administration (B.B.A.)',
    facultyKhmer: 'មហាវិទ្យាល័យពាណិជ្ជកម្ម & សេដ្ឋកិច្ច',
    facultyEnglish: 'Faculty of Business & Economics',
    academicYear: '2025-2026',
    termKhmer: 'ឆ្នាំទី ៤ - ឆមាសទី ១',
    termEnglish: 'Year 4 - Semester 1',
    advisorKhmer: 'សាស្ត្រាចារ្យរង កែវ ចរិយា (Assoc. Prof. Chariya Keo)',
    advisorEnglish: 'Assoc. Prof. Chariya Keo',
    totalCredits: 15,
    schedule: [
      {
        id: 'bus401-m',
        dayOfWeek: 'Mon',
        startTime: '09:15',
        endTime: '10:45',
        courseCode: 'BUS401',
        courseKhmer: 'ការគ្រប់គ្រងយុទ្ធសាស្ត្រអាជីវកម្ម (Strategic Business Management)',
        courseEnglish: 'Strategic Business & Corporate Leadership',
        credits: 3,
        lecturerKhmer: 'សាស្ត្រាចារ្យរង កែវ ចរិយា',
        lecturerEnglish: 'Assoc. Prof. Chariya Keo',
        roomCode: 'Biz-405',
        buildingCode: 'BLD-BIZ',
        buildingNameKhmer: 'អគារពាណិជ្ជកម្ម (ជាន់ទី ៤)',
        buildingNameEnglish: 'Business Hall (4th Fl)',
        floorKhmer: 'ជាន់ទី ៤',
        floorEnglish: '4th Floor',
        color: 'from-amber-700 to-rose-700'
      },
      {
        id: 'bus102-t',
        dayOfWeek: 'Tue',
        startTime: '13:30',
        endTime: '15:00',
        courseCode: 'BUS102',
        courseKhmer: 'គោលការណ៍គណនេយ្យហិរញ្ញវត្ថុ & សវនកម្មកម្រិតខ្ពស់',
        courseEnglish: 'Advanced Financial Accounting & Auditing',
        credits: 3,
        lecturerKhmer: 'សាស្ត្រាចារ្យរង កែវ ចរិយា',
        lecturerEnglish: 'Assoc. Prof. Chariya Keo',
        roomCode: 'Biz-202',
        buildingCode: 'BLD-BIZ',
        buildingNameKhmer: 'អគារពាណិជ្ជកម្ម (ជាន់ទី ២)',
        buildingNameEnglish: 'Business Hall (2nd Fl)',
        floorKhmer: 'ជាន់ទី ២',
        floorEnglish: '2nd Floor',
        color: 'from-amber-700 to-rose-700'
      },
      {
        id: 'bus401-w',
        dayOfWeek: 'Wed',
        startTime: '09:15',
        endTime: '10:45',
        courseCode: 'BUS401',
        courseKhmer: 'ការវិភាគករណីសិក្សា M&A និងការវិនិយោគអន្តរជាតិ',
        courseEnglish: 'Mergers & International Investment Cases',
        credits: 3,
        lecturerKhmer: 'សាស្ត្រាចារ្យរង កែវ ចរិយា',
        lecturerEnglish: 'Assoc. Prof. Chariya Keo',
        roomCode: 'Biz-405',
        buildingCode: 'BLD-BIZ',
        buildingNameKhmer: 'អគារពាណិជ្ជកម្ម (ជាន់ទី ៤)',
        buildingNameEnglish: 'Business Hall (4th Fl)',
        floorKhmer: 'ជាន់ទី ៤',
        floorEnglish: '4th Floor',
        color: 'from-amber-700 to-rose-700'
      },
      {
        id: 'bus102-th',
        dayOfWeek: 'Thu',
        startTime: '13:30',
        endTime: '15:00',
        courseCode: 'BUS102',
        courseKhmer: 'របាយការណ៍ហិរញ្ញវត្ថុ IFRS & ការវិភាគទិន្នន័យសាជីវកម្ម',
        courseEnglish: 'IFRS Reporting & Financial Modeling',
        credits: 3,
        lecturerKhmer: 'សាស្ត្រាចារ្យរង កែវ ចរិយា',
        lecturerEnglish: 'Assoc. Prof. Chariya Keo',
        roomCode: 'Biz-202',
        buildingCode: 'BLD-BIZ',
        buildingNameKhmer: 'អគារពាណិជ្ជកម្ម (ជាន់ទី ២)',
        buildingNameEnglish: 'Business Hall (2nd Fl)',
        floorKhmer: 'ជាន់ទី ២',
        floorEnglish: '2nd Floor',
        color: 'from-amber-700 to-rose-700'
      }
    ]
  }
];

const DAY_NUM_MAP: Record<number, 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat'> = {
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat'
};

const SLOT_COLORS = [
  'from-blue-600 to-indigo-600',
  'from-emerald-600 to-teal-600',
  'from-purple-600 to-pink-600',
  'from-amber-600 to-orange-600',
  'from-cyan-600 to-blue-600',
  'from-rose-600 to-red-600'
];

export default function StudentScheduleView() {
  const { t, locale } = useLanguage();

  // Live database state
  const [dbStudents, setDbStudents] = useState<Student[]>([]);
  const [dbClasses, setDbClasses] = useState<SchoolClass[]>([]);
  const [dbSubjects, setDbSubjects] = useState<Subject[]>([]);
  const [dbSlots, setDbSlots] = useState<TimetableSlot[]>([]);
  const [loadingDb, setLoadingDb] = useState<boolean>(true);

  // Active student state
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'weekly' | 'daily' | 'buildings' | 'map'>('weekly');
  const [selectedDay, setSelectedDay] = useState<'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat'>('Mon');

  // Search & Filter in buildings directory
  const [buildingSearch, setBuildingSearch] = useState<string>('');
  const [selectedBuildingFilter, setSelectedBuildingFilter] = useState<string>('All');

  // Modal states
  const [selectedRoomModal, setSelectedRoomModal] = useState<{
    roomCode: string;
    building: CampusBuilding;
    roomDetails?: {
      code: string;
      floor: string;
      capacity: number;
      type: string;
      features: string[];
    };
  } | null>(null);

  const [selectedBuildingDetail, setSelectedBuildingDetail] = useState<CampusBuilding | null>(null);
  const [isPrintSlipOpen, setIsPrintSlipOpen] = useState<boolean>(false);

  useEffect(() => {
    async function loadInitial() {
      setLoadingDb(true);
      const [stuRes, clsRes, subRes] = await Promise.all([
        api.getStudents(),
        api.getClasses(),
        api.getSubjects()
      ]);
      if (stuRes.success && stuRes.data) {
        setDbStudents(stuRes.data.items);
        if (stuRes.data.items.length > 0) {
          setSelectedStudentId(String(stuRes.data.items[0].id));
        }
      }
      if (clsRes.success && clsRes.data) setDbClasses(clsRes.data);
      if (subRes.success && subRes.data) setDbSubjects(subRes.data);
      setLoadingDb(false);
    }
    loadInitial();
  }, []);

  const activeDbStudent =
    dbStudents.find(s => String(s.id) === selectedStudentId) || dbStudents[0];

  const activeDbClass =
    dbClasses.find(c => c.id === activeDbStudent?.currentClassId) ||
    dbClasses.find(c => c.name === activeDbStudent?.currentClassName) ||
    dbClasses[0];

  useEffect(() => {
    async function loadSlots() {
      if (!activeDbClass?.id) {
        setDbSlots([]);
        return;
      }
      const res = await api.getTimetable(activeDbClass.id);
      if (res.success && res.data) {
        setDbSlots(res.data);
      } else {
        setDbSlots([]);
      }
    }
    loadSlots();
  }, [activeDbClass?.id]);

  // Build LectureSession list strictly from DB TimetableSlots
  const activeSchedule: LectureSession[] = dbSlots.map((slot, idx) => {
    const matchedSubject = dbSubjects.find(
      sub =>
        sub.khmerName === slot.subjectName ||
        sub.englishName === slot.subjectName ||
        slot.subjectName.includes(sub.khmerName)
    );
    const roomStr = slot.room || activeDbClass?.roomNumber || 'Hall-101';
    let bldCode = 'BLD-A';
    if (roomStr.toLowerCase().includes('lab')) bldCode = 'BLD-LAB';
    else if (roomStr.toLowerCase().includes('stem')) bldCode = 'BLD-STEM';
    else if (roomStr.toLowerCase().includes('ifl')) bldCode = 'BLD-IFL';
    else if (roomStr.toLowerCase().includes('biz')) bldCode = 'BLD-BIZ';
    const bld = mockBuildings.find(b => b.code === bldCode) || mockBuildings[0];
    const dayKey = DAY_NUM_MAP[Number(slot.dayOfWeek)] || 'Mon';

    return {
      id: String(slot.id),
      dayOfWeek: dayKey,
      startTime: slot.startTime,
      endTime: slot.endTime,
      courseCode: matchedSubject?.code || `SUB-${idx + 1}`,
      courseKhmer: matchedSubject?.khmerName || slot.subjectName,
      courseEnglish: matchedSubject?.englishName || slot.subjectName,
      credits: matchedSubject?.creditHours ?? 2,
      lecturerKhmer: slot.teacherName || 'គ្រូបង្រៀនប្រចាំមុខវិជ្ជា',
      lecturerEnglish: slot.teacherName || 'Subject Teacher',
      roomCode: roomStr,
      buildingCode: bld.code,
      buildingNameKhmer: bld.nameKhmer,
      buildingNameEnglish: bld.nameEnglish,
      floorKhmer: 'ជាន់ផ្ទាល់ដី / ជាន់ទី១',
      floorEnglish: 'Ground / 1st Floor',
      color: SLOT_COLORS[idx % SLOT_COLORS.length],
      isLab: roomStr.toLowerCase().includes('lab')
    };
  });

  const isLowerSec =
    (activeDbClass?.gradeLevel || activeDbStudent?.currentGradeLevel || '').includes('អនុវិទ្យាល័យ') ||
    /^[789]/.test(activeDbClass?.name || activeDbStudent?.currentClassName || '');

  const currentStudent: StudentScheduleProfile = {
    studentId: activeDbStudent ? String(activeDbStudent.id) : '0',
    admissionNo: activeDbStudent?.admissionNumber || '—',
    nameKhmer: activeDbStudent?.khmerName || (loadingDb ? 'កំពុងទាញយក...' : 'មិនទាន់មានសិស្ស'),
    nameEnglish: activeDbStudent?.englishName || 'Secondary Student',
    avatarUrl: activeDbStudent?.photoUrl || '',
    cohort: activeDbClass?.name || activeDbStudent?.currentClassName || '—',
    majorKhmer: activeDbClass?.gradeLevel || activeDbStudent?.currentGradeLevel || 'មធ្យមសិក្សាទុតិយភូមិ (Grades 7-12)',
    majorEnglish: isLowerSec ? 'Lower Secondary (Grades 7-9)' : 'Upper Secondary (Grades 10-12)',
    facultyKhmer: isLowerSec ? 'អនុវិទ្យាល័យ (ថ្នាក់ទី ៧-៩)' : 'វិទ្យាល័យ (ថ្នាក់ទី ១០-១២)',
    facultyEnglish: isLowerSec ? 'Lower Secondary Education' : 'Upper Secondary Education',
    academicYear: activeDbClass?.academicYearName || '2025-2026',
    termKhmer: 'កម្មវិធីសិក្សារដ្ឋ (MoEYS)',
    termEnglish: 'Public Secondary Curriculum',
    advisorKhmer: activeDbClass?.homeroomTeacherName || 'គ្រូបន្ទុកថ្នាក់',
    advisorEnglish: activeDbClass?.homeroomTeacherName || 'Homeroom Teacher',
    totalCredits: activeSchedule.length,
    schedule: activeSchedule
  };

  // Filter lectures for selected day in Daily Agenda
  const dailyLectures = activeSchedule
    .filter(s => s.dayOfWeek === selectedDay)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  // Build time slots dynamically from DB timetable entries
  const distinctSlotPairs = Array.from(
    new Map(
      activeSchedule.map(s => [
        `${s.startTime}|${s.endTime}`,
        { start: s.startTime, end: s.endTime }
      ])
    ).values()
  ).sort((a, b) => a.start.localeCompare(b.start));

  const timeSlots: { start: string; end: string; label: string; session: string; isBreak?: boolean }[] = [];
  if (distinctSlotPairs.length === 0) {
    timeSlots.push(
      { start: '07:00', end: '08:40', label: '07:00 - 08:40', session: 'Morning 1' },
      { start: '08:50', end: '10:30', label: '08:50 - 10:30', session: 'Morning 2' },
      { start: '11:30', end: '13:30', label: '11:30 - 13:30', session: 'Lunch Break', isBreak: true },
      { start: '14:00', end: '15:40', label: '14:00 - 15:40', session: 'Afternoon 1' }
    );
  } else {
    let insertedBreak = false;
    distinctSlotPairs.forEach((pair, index) => {
      if (!insertedBreak && pair.start >= '12:00' && index > 0) {
        timeSlots.push({
          start: '11:30',
          end: '13:30',
          label: '11:30 - 13:30',
          session: 'Lunch Break',
          isBreak: true
        });
        insertedBreak = true;
      }
      timeSlots.push({
        start: pair.start,
        end: pair.end,
        label: `${pair.start} - ${pair.end}`,
        session: pair.start < '12:00' ? 'ព្រឹក (AM)' : 'រសៀល (PM)'
      });
    });
  }

  const baseDays: { key: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat'; km: string; en: string }[] = [
    { key: 'Mon', km: 'ថ្ងៃច័ន្ទ', en: 'Monday' },
    { key: 'Tue', km: 'ថ្ងៃអង្គារ', en: 'Tuesday' },
    { key: 'Wed', km: 'ថ្ងៃពុធ', en: 'Wednesday' },
    { key: 'Thu', km: 'ថ្ងៃព្រហស្បតិ៍', en: 'Thursday' },
    { key: 'Fri', km: 'ថ្ងៃសុក្រ', en: 'Friday' }
  ];
  const hasSaturday = activeSchedule.some(s => s.dayOfWeek === 'Sat');
  const daysList = hasSaturday
    ? [...baseDays, { key: 'Sat' as const, km: 'ថ្ងៃសៅរ៍', en: 'Saturday' }]
    : baseDays;

  // Helper to open room modal
  const handleOpenRoomModal = (roomCode: string, buildingCode: string) => {
    const bld = mockBuildings.find(b => b.code === buildingCode) || mockBuildings[0];
    const room = bld.rooms.find(r => r.code === roomCode);
    setSelectedRoomModal({
      roomCode,
      building: bld,
      roomDetails: room
    });
  };

  const filteredBuildings = mockBuildings.filter(bld => {
    const matchesFilter = selectedBuildingFilter === 'All' || bld.code === selectedBuildingFilter;
    const matchesSearch =
      bld.nameKhmer.toLowerCase().includes(buildingSearch.toLowerCase()) ||
      bld.nameEnglish.toLowerCase().includes(buildingSearch.toLowerCase()) ||
      bld.badge.toLowerCase().includes(buildingSearch.toLowerCase()) ||
      bld.rooms.some(r => r.code.toLowerCase().includes(buildingSearch.toLowerCase()));
    return matchesFilter && matchesSearch;
  });

  const avatarInitials =
    currentStudent.nameEnglish
      .split(' ')
      .filter(Boolean)
      .map(n => n[0])
      .join('')
      .slice(0, 2) || currentStudent.nameKhmer.charAt(0);

  return (
    <div className="space-y-6">
      {/* HEADER & STUDENT PROFILE HERO */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 sm:p-8 text-white shadow-xl">
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="absolute -left-20 -bottom-20 h-64 w-64 rounded-full bg-purple-500/10 blur-3xl" />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            {/* Student Avatar / Badge */}
            <div className="relative flex h-18 w-18 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 p-1 shadow-lg shadow-blue-500/30">
              {currentStudent.avatarUrl ? (
                <img
                  src={currentStudent.avatarUrl}
                  alt={currentStudent.nameEnglish}
                  className="h-full w-full rounded-xl object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-xl bg-slate-900/40 text-xl sm:text-2xl font-black text-white backdrop-blur-sm">
                  {avatarInitials}
                </div>
              )}
              <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 ring-2 ring-slate-900">
                <ShieldCheck className="h-3.5 w-3.5 text-white" />
              </div>
            </div>

            {/* Student Info */}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-blue-500/20 px-2.5 py-0.5 text-[11px] font-bold text-blue-300 border border-blue-500/30">
                  {currentStudent.admissionNo}
                </span>
                <span className="rounded-md bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-bold text-indigo-300 border border-indigo-500/30">
                  {currentStudent.cohort}
                </span>
                <span className="rounded-md bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 border border-emerald-500/30">
                  {locale === 'km' ? 'កំពុងសិក្សា (DB Live)' : 'Active Enrolled (DB Live)'}
                </span>
              </div>
              <h1 className="mt-1.5 text-2xl sm:text-3xl font-black tracking-tight text-white">
                {locale === 'km' ? currentStudent.nameKhmer : currentStudent.nameEnglish}
                <span className="ml-2 text-sm sm:text-base font-normal text-slate-400">
                  ({locale === 'km' ? currentStudent.nameEnglish : currentStudent.nameKhmer})
                </span>
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-300 flex items-center gap-2 flex-wrap">
                <GraduationCap className="h-4 w-4 text-blue-400" />
                <span>{locale === 'km' ? currentStudent.majorKhmer : currentStudent.majorEnglish}</span>
                <span className="text-slate-600">•</span>
                <span>{locale === 'km' ? currentStudent.termKhmer : currentStudent.termEnglish}</span>
                <span className="text-slate-600">•</span>
                <span className="text-amber-400 font-semibold">{currentStudent.totalCredits} {locale === 'km' ? 'ម៉ោង/សប្តាហ៍' : 'Hours/Week'}</span>
              </p>
            </div>
          </div>

          {/* Quick Controls: Student Switcher & Print Slip */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-col">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                {locale === 'km' ? 'ប្តូរសិស្ស / ថ្នាក់រៀន (ពីមូលដ្ឋានទិន្នន័យ)' : 'Select Student (Database)'}
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2 text-xs font-semibold text-white shadow-inner focus:border-blue-500 focus:outline-none"
              >
                {dbStudents.length === 0 ? (
                  <option value="">{loadingDb ? 'Loading...' : 'No students in DB'}</option>
                ) : (
                  dbStudents.map((stu) => (
                    <option key={stu.id} value={String(stu.id)}>
                      {stu.admissionNumber} - {stu.khmerName} ({stu.currentClassName || '—'})
                    </option>
                  ))
                )}
              </select>
            </div>

            <button
              onClick={() => setIsPrintSlipOpen(true)}
              className="mt-4 sm:mt-0 flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-blue-600/30 transition-all hover:brightness-110 active:scale-95"
            >
              <Printer className="h-4 w-4" />
              <span>{locale === 'km' ? 'បោះពុម្ពកាលវិភាគ' : 'Print Timetable Slip'}</span>
            </button>
          </div>
        </div>

        {/* View Mode Tabs Pill */}
        <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-800/80 pt-5">
          <button
            onClick={() => setViewMode('weekly')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              viewMode === 'weekly'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
                : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <CalendarDays className="h-4 w-4" />
            <span>{locale === 'km' ? 'កាលវិភាគប្រចាំសប្តាហ៍' : 'Weekly Timetable'}</span>
          </button>

          <button
            onClick={() => setViewMode('daily')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              viewMode === 'daily'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
                : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>{locale === 'km' ? 'កាលវិភាគប្រចាំថ្ងៃ (Agenda)' : "Today's Agenda"}</span>
          </button>

          <button
            onClick={() => setViewMode('buildings')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              viewMode === 'buildings'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
                : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Building2 className="h-4 w-4" />
            <span>{locale === 'km' ? 'អគារ និងបន្ទប់សិក្សាវិទ្យាល័យ' : 'High School Buildings & Rooms'}</span>
          </button>

          <button
            onClick={() => setViewMode('map')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              viewMode === 'map'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
                : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <MapPin className="h-4 w-4" />
            <span>{locale === 'km' ? 'ផែនទីទីតាំងអគារវិទ្យាល័យ' : 'High School Campus Map'}</span>
          </button>
        </div>
      </div>

      {/* VIEW MODE 1: WEEKLY TIMETABLE GRID */}
      {viewMode === 'weekly' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
            <div>
              <h2 className="text-base font-black text-slate-800">
                {locale === 'km' ? 'កាលវិភាគបង្រៀនប្រចាំសប្តាហ៍' : 'Weekly Lecture Timetable'}
              </h2>
              <p className="text-xs text-slate-500">
                {locale === 'km'
                  ? 'ចុចលើបន្ទប់ ឬអគារណាមួយដើម្បីពិនិត្យទីតាំងជាក់ស្តែង បរិក្ខារ និងទិសដៅដើរ'
                  : 'Click any classroom or building badge to view its exact location, amenities, and walking directions'}
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
                <span>{locale === 'km' ? 'ទ្រឹស្តី (Theory)' : 'Theory'}</span>
              </span>
              <span className="flex items-center gap-1.5 ml-2">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                <span>{locale === 'km' ? 'អនុវត្ត (Lab)' : 'Computer Lab'}</span>
              </span>
            </div>
          </div>

          {/* Grid Table Container */}
          <div className="overflow-x-auto rounded-3xl border border-slate-200/80 bg-white shadow-sm">
            <div className="min-w-[900px]">
              {/* Header Days */}
              <div className={`grid ${daysList.length === 6 ? 'grid-cols-7' : 'grid-cols-6'} border-b border-slate-200 bg-slate-50/80 text-center text-xs font-bold text-slate-700`}>
                <div className="py-3.5 px-3 border-r border-slate-200 text-slate-400 uppercase tracking-wider text-[11px]">
                  {locale === 'km' ? 'ម៉ោងសិក្សា' : 'Time Slot'}
                </div>
                {daysList.map(d => (
                  <div key={d.key} className="py-3.5 px-3 border-r last:border-r-0 border-slate-200">
                    <div className="text-slate-800 font-black">{locale === 'km' ? d.km : d.en}</div>
                    <div className="text-[10px] text-slate-400 font-medium">{locale === 'km' ? d.en : d.km}</div>
                  </div>
                ))}
              </div>

              {/* Time Slot Rows */}
              <div className="divide-y divide-slate-100">
                {timeSlots.map(slot => {
                  if (slot.isBreak) {
                    return (
                      <div key={slot.start} className={`grid ${daysList.length === 6 ? 'grid-cols-7' : 'grid-cols-6'} bg-amber-50/40 border-y border-amber-100`}>
                        <div className="py-3 px-3 text-center border-r border-amber-100 flex flex-col justify-center">
                          <span className="text-[11px] font-bold text-amber-700">{slot.label}</span>
                          <span className="text-[9px] text-amber-600/80 uppercase">{slot.session}</span>
                        </div>
                        <div className={`${daysList.length === 6 ? 'col-span-6' : 'col-span-5'} py-2.5 px-6 flex items-center justify-center gap-2 text-xs font-semibold text-amber-700`}>
                          <Clock className="h-4 w-4 text-amber-600" />
                          <span>{locale === 'km' ? 'សម្រាកថ្ងៃត្រង់ & បរិភោគអាហារ (Campus Lunch Break)' : 'Campus Lunch & Refreshment Break'}</span>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={slot.start} className={`grid ${daysList.length === 6 ? 'grid-cols-7' : 'grid-cols-6'} hover:bg-slate-50/40 transition-colors`}>
                      {/* Time Slot Label */}
                      <div className="py-4 px-3 text-center border-r border-slate-200 bg-slate-50/30 flex flex-col justify-center">
                        <span className="text-xs font-black text-slate-800">{slot.start}</span>
                        <span className="text-[10px] text-slate-400 font-medium">to {slot.end}</span>
                        <span className="mt-1 text-[9px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 py-0.5 px-1.5 rounded-md inline-block mx-auto">
                          {slot.session}
                        </span>
                      </div>

                      {/* Day Columns */}
                      {daysList.map(d => {
                        const session = activeSchedule.find(
                          s => s.dayOfWeek === d.key && s.startTime === slot.start
                        );

                        return (
                          <div
                            key={d.key}
                            className="p-2 border-r last:border-r-0 border-slate-200 min-h-[120px] flex flex-col justify-between"
                          >
                            {session ? (
                              <div
                                className={`group relative flex flex-col justify-between rounded-2xl p-3 text-white shadow-md transition-all hover:shadow-lg hover:-translate-y-0.5 bg-gradient-to-br ${session.color}`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-1 mb-1">
                                    <span className="rounded-md bg-black/25 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                                      {session.courseCode}
                                    </span>
                                    <span className="text-[10px] font-bold text-white/90 bg-white/20 px-1.5 py-0.2 rounded">
                                      {locale === 'km' ? '៥០នាទី' : '50m'}
                                    </span>
                                  </div>

                                  <h4 className="text-xs font-black leading-tight text-white line-clamp-2">
                                    {locale === 'km' ? session.courseKhmer : session.courseEnglish}
                                  </h4>

                                  <p className="mt-1 text-[10px] text-white/80 font-medium flex items-center gap-1">
                                    <User className="h-3 w-3 shrink-0" />
                                    <span className="truncate">
                                      {locale === 'km' ? session.lecturerKhmer : session.lecturerEnglish}
                                    </span>
                                  </p>
                                </div>

                                {/* Room & Building Badge (Clickable!) */}
                                <button
                                  type="button"
                                  onClick={() => handleOpenRoomModal(session.roomCode, session.buildingCode)}
                                  className="mt-2 flex items-center justify-between rounded-xl bg-black/30 hover:bg-black/45 p-1.5 px-2 text-[10px] font-bold text-white backdrop-blur-sm transition-all border border-white/10"
                                  title="ចុចដើម្បីពិនិត្យទីតាំងបន្ទប់ និងអគារ"
                                >
                                  <div className="flex items-center gap-1.5 truncate">
                                    <MapPin className="h-3 w-3 text-amber-300 shrink-0" />
                                    <span className="font-extrabold text-amber-200">{session.roomCode}</span>
                                    <span className="text-white/70 truncate text-[9px]">• {session.buildingNameKhmer}</span>
                                  </div>
                                  <ChevronRight className="h-3 w-3 text-white/60 shrink-0" />
                                </button>
                              </div>
                            ) : (
                              <div className="h-full rounded-xl border border-dashed border-slate-100 p-2 flex items-center justify-center text-[10px] text-slate-300">
                                —
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW MODE 2: TODAY'S AGENDA (DAILY TIMELINE) */}
      {viewMode === 'daily' && (
        <div className="space-y-6">
          {/* Day Selector Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-bold text-slate-800">
                {locale === 'km' ? 'ជ្រើសរើសថ្ងៃដើម្បីមើលកាលវិភាគ៖' : 'Select Day to View Agenda:'}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {daysList.map(d => (
                <button
                  key={d.key}
                  onClick={() => setSelectedDay(d.key)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                    selectedDay === d.key
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {locale === 'km' ? d.km : d.en}
                </button>
              ))}
            </div>
          </div>

          {/* Agenda Timeline Cards */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-black text-slate-900">
                  {daysList.find(d => d.key === selectedDay)?.[locale === 'km' ? 'km' : 'en']} — {locale === 'km' ? 'កាលវិភាគបង្រៀន' : 'Lectures Agenda'}
                </h3>
                <p className="text-xs text-slate-500">
                  {dailyLectures.length} {locale === 'km' ? 'មុខវិជ្ជាត្រូវរៀនក្នុងថ្ងៃនេះ' : 'sessions scheduled for this day'}
                </p>
              </div>
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-600 border border-blue-200">
                {currentStudent.cohort}
              </span>
            </div>

            {dailyLectures.length === 0 ? (
              <div className="py-16 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <Calendar className="h-7 w-7" />
                </div>
                <h4 className="mt-3 text-sm font-bold text-slate-700">
                  {locale === 'km' ? 'ពុំមានម៉ោងបង្រៀននៅក្នុងថ្ងៃនេះទេ' : 'No Lectures Scheduled for This Day'}
                </h4>
                <p className="mt-1 text-xs text-slate-400">
                  {locale === 'km' ? 'សូមរីករាយជាមួយនឹងពេលវេលាស្វ័យសិក្សា ឬស្រាវជ្រាវក្នុងបណ្ណាល័យ' : 'Enjoy self-study, lab experiments, or library research time.'}
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {dailyLectures.map((item, index) => (
                  <div
                    key={item.id}
                    className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-5 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 hover:bg-slate-50 transition-all hover:border-blue-300"
                  >
                    <div className="flex items-start gap-4">
                      {/* Order and time status badge */}
                      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-blue-600 text-white shadow-md shadow-blue-500/20">
                        <span className="text-[10px] font-bold uppercase">{item.dayOfWeek}</span>
                        <span className="text-sm font-black">#{index + 1}</span>
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-blue-100 text-blue-700 px-2.5 py-0.5 text-xs font-black">
                            {item.courseCode}
                          </span>
                          <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            {item.startTime} - {item.endTime}
                          </span>
                          <span className="rounded-md bg-slate-200 text-slate-700 px-2 py-0.5 text-[10px] font-bold">
                            {locale === 'km' ? '៥០ នាទី (១ ម៉ោងសិក្សា)' : '50 min (1 Period)'}
                          </span>
                        </div>

                        <h4 className="mt-1.5 text-base font-black text-slate-900">
                          {locale === 'km' ? item.courseKhmer : item.courseEnglish}
                        </h4>

                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          <span className="flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5 text-blue-500" />
                            <span className="font-medium">
                              {locale === 'km' ? item.lecturerKhmer : item.lecturerEnglish}
                            </span>
                          </span>

                          <span className="flex items-center gap-1.5">
                            <Building2 className="h-3.5 w-3.5 text-indigo-500" />
                            <span className="font-semibold text-slate-800">
                              {item.buildingNameKhmer} ({item.floorKhmer})
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Room & Actions */}
                    <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 pt-3 md:pt-0 border-slate-200">
                      <div className="text-right">
                        <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                          {locale === 'km' ? 'បន្ទប់សិក្សា' : 'Lecture Room'}
                        </div>
                        <div className="text-lg font-black text-blue-600">{item.roomCode}</div>
                      </div>

                      <button
                        onClick={() => handleOpenRoomModal(item.roomCode, item.buildingCode)}
                        className="flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-xs font-bold text-blue-600 shadow-sm hover:bg-blue-50 transition-all active:scale-95"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        <span>{locale === 'km' ? 'ពិនិត្យទីតាំង & បរិក្ខារ' : 'View Room Info'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW MODE 3: CAMPUS BUILDINGS & ROOMS DIRECTORY */}
      {viewMode === 'buildings' && (
        <div className="space-y-6">
          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={buildingSearch}
                onChange={(e) => setBuildingSearch(e.target.value)}
                placeholder={locale === 'km' ? 'ស្វែងរកអគារ ឬបន្ទប់សិក្សា (ឧ. Hall-302, Lab-104, STEM...)' : 'Search building or room number (e.g., Hall-302, Lab-104)...'}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-4 text-xs font-medium text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              <span className="text-xs font-bold text-slate-400 whitespace-nowrap">
                {locale === 'km' ? 'ចម្រោះអគារ៖' : 'Filter:'}
              </span>
              <button
                onClick={() => setSelectedBuildingFilter('All')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
                  selectedBuildingFilter === 'All'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {locale === 'km' ? 'ទាំងអស់ (All)' : 'All Buildings'}
              </button>
              {mockBuildings.map(b => (
                <button
                  key={b.code}
                  onClick={() => setSelectedBuildingFilter(b.code)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
                    selectedBuildingFilter === b.code
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {b.badge}
                </button>
              ))}
            </div>
          </div>

          {/* Buildings Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredBuildings.map((building) => (
              <div
                key={building.id}
                className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all hover:shadow-md hover:border-blue-300"
              >
                <div>
                  {/* Building Header Badge */}
                  <div className="flex items-center justify-between mb-3">
                    <span className="rounded-xl bg-blue-100 text-blue-700 px-3 py-1 text-xs font-black">
                      {building.badge}
                    </span>
                    <span className="text-xs font-bold text-slate-400">
                      {building.floorsCount} {locale === 'km' ? 'ជាន់' : 'Floors'} • {building.totalRooms} {locale === 'km' ? 'បន្ទប់' : 'Rooms'}
                    </span>
                  </div>

                  <h3 className="text-base font-black text-slate-900 leading-snug">
                    {locale === 'km' ? building.nameKhmer : building.nameEnglish}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 font-medium">
                    {locale === 'km' ? building.nameEnglish : building.nameKhmer}
                  </p>

                  <div className="mt-3 flex items-start gap-2 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <MapPin className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
                    <span className="text-[11px] leading-relaxed">
                      {locale === 'km' ? building.locationKhmer : building.locationEnglish}
                    </span>
                  </div>

                  {/* Amenities List */}
                  <div className="mt-4">
                    <div className="text-[10px] uppercase font-bold text-slate-400 mb-1.5 tracking-wider">
                      {locale === 'km' ? 'បរិក្ខារ & ឧបករណ៍បំពាក់' : 'Key Amenities'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(locale === 'km' ? building.amenitiesKhmer : building.amenitiesEnglish).slice(0, 4).map((amenity, i) => (
                        <span
                          key={i}
                          className="rounded-lg bg-slate-100 text-slate-700 px-2 py-0.5 text-[10px] font-semibold"
                        >
                          ✓ {amenity}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Active Classrooms inside this building */}
                  <div className="mt-4">
                    <div className="text-[10px] uppercase font-bold text-slate-400 mb-1.5 tracking-wider">
                      {locale === 'km' ? 'បន្ទប់សិក្សាសំខាន់ៗ' : 'Featured Lecture Rooms'}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {building.rooms.map((room) => (
                        <button
                          key={room.code}
                          onClick={() => handleOpenRoomModal(room.code, building.code)}
                          className="flex items-center gap-1 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 px-2.5 py-1 text-xs font-bold transition-all border border-blue-200"
                        >
                          <span>{room.code}</span>
                          <span className="text-[10px] text-blue-500 font-normal">({room.capacity} seats)</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Card Action */}
                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs text-slate-500">
                    {locale === 'km' ? building.directionsKhmer.slice(0, 40) + '...' : building.directionsEnglish.slice(0, 40) + '...'}
                  </span>
                  <button
                    onClick={() => setSelectedBuildingDetail(building)}
                    className="flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700"
                  >
                    <span>{locale === 'km' ? 'ព័ត៌មានលម្អិត' : 'Full Details'}</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIEW MODE 4: INTERACTIVE CAMPUS MAP LOCATOR */}
      {viewMode === 'map' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <div>
                <h3 className="text-lg font-black text-slate-900">
                  {locale === 'km' ? 'ផែនទីទីតាំងអគារសិក្សា វិទ្យាល័យ' : 'High School Campus Map & Building Locator'}
                </h3>
                <p className="text-xs text-slate-500">
                  {locale === 'km'
                    ? 'ចុចលើចំណុចអគារណាមួយដើម្បីពិនិត្យឈ្មោះអគារ ជាន់ និងបន្ទប់ដែលត្រូវសិក្សា'
                    : 'Click any building marker to inspect floor plans, lecture rooms, and directions.'}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                <Compass className="h-4 w-4 text-blue-600" />
                <span>{locale === 'km' ? 'មហាវិថីសហព័ន្ធរុស្ស៊ី (Russian Federation Blvd)' : 'Russian Federation Blvd (Main Entrance)'}</span>
              </div>
            </div>

            {/* Visual SVG Schematic Campus Map */}
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 p-6 text-white min-h-[460px] flex flex-col justify-between">
              {/* Background Campus Grid Grid Lines */}
              <div className="absolute inset-0 bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:24px_24px] opacity-25" />

              {/* Main Entrance Highway */}
              <div className="relative z-10 w-full rounded-xl bg-slate-800/90 border border-slate-700 p-3 text-center mb-6">
                <div className="flex items-center justify-center gap-2 text-xs font-bold text-amber-400">
                  <Navigation className="h-4 w-4" />
                  <span>
                    {locale === 'km'
                      ? 'ច្រកចូលធំទី ១ & ទី ២ — មហាវិថីសហព័ន្ធរុស្ស៊ី (Russian Federation Blvd)'
                      : 'Main Gates 1 & 2 — Russian Federation Blvd'}
                  </span>
                </div>
              </div>

              {/* Campus Buildings Visual Layout */}
              <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-6 my-auto">
                {/* Building A */}
                <button
                  type="button"
                  onClick={() => {
                    const b = mockBuildings.find(b => b.code === 'BLD-A')!;
                    setSelectedBuildingDetail(b);
                  }}
                  className="group relative flex flex-col items-center justify-center rounded-2xl border-2 border-blue-500/50 bg-blue-950/60 p-5 text-center transition-all hover:border-blue-400 hover:bg-blue-900/70 hover:scale-105 shadow-lg shadow-blue-500/10"
                >
                  <div className="absolute -top-3 rounded-full bg-blue-600 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                    {locale === 'km' ? 'អគារ A (ស្នូល)' : 'Building A (Core)'}
                  </div>
                  <Building2 className="h-10 w-10 text-blue-400 group-hover:scale-110 transition-transform mb-2" />
                  <div className="text-sm font-black text-white">Hall-302 • Hall-105</div>
                  <div className="text-xs text-blue-300 mt-1">
                    {locale === 'km' ? 'មហាវិទ្យាល័យវិទ្យាសាស្ត្រ' : 'Faculty of Science'}
                  </div>
                  <div className="mt-3 text-[10px] text-slate-400 bg-slate-800/80 px-2 py-1 rounded-md">
                    {locale === 'km' ? '៤ ជាន់ • ទល់មុខបណ្ណាល័យ' : '4 Floors • Opposite Library'}
                  </div>
                </button>

                {/* Central Hun Sen Library & Computer Lab Center */}
                <div className="flex flex-col gap-4">
                  {/* Hun Sen Central Library */}
                  <div className="rounded-2xl border border-indigo-500/30 bg-indigo-950/40 p-4 text-center">
                    <BookOpen className="mx-auto h-7 w-7 text-indigo-400 mb-1" />
                    <div className="text-xs font-black text-white">
                      {locale === 'km' ? 'បណ្ណាល័យសម្តេច ហ៊ុន សែន' : 'Hun Sen Central Library'}
                    </div>
                    <div className="text-[10px] text-indigo-300">
                      {locale === 'km' ? 'បន្ទប់ស្វ័យសិក្សា & សៀវភៅស្រាវជ្រាវ' : 'Digital Study & Research'}
                    </div>
                  </div>

                  {/* Building C: Computer Labs */}
                  <button
                    type="button"
                    onClick={() => {
                      const b = mockBuildings.find(b => b.code === 'BLD-LAB')!;
                      setSelectedBuildingDetail(b);
                    }}
                    className="group relative flex flex-col items-center justify-center rounded-2xl border-2 border-amber-500/50 bg-amber-950/60 p-4 text-center transition-all hover:border-amber-400 hover:bg-amber-900/70 hover:scale-105 shadow-lg shadow-amber-500/10"
                  >
                    <div className="absolute -top-3 rounded-full bg-amber-600 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                      {locale === 'km' ? 'អគារ Lab កុំព្យូទ័រ' : 'Computer Lab C'}
                    </div>
                    <Monitor className="h-8 w-8 text-amber-400 group-hover:scale-110 transition-transform mb-1.5" />
                    <div className="text-xs font-black text-white">Lab-104 • Lab-208</div>
                    <div className="text-[10px] text-amber-300">
                      {locale === 'km' ? '២៨០+ Workstations (GPU & Mac)' : '280+ High-end Workstations'}
                    </div>
                  </button>
                </div>

                {/* STEM Complex */}
                <button
                  type="button"
                  onClick={() => {
                    const b = mockBuildings.find(b => b.code === 'BLD-STEM')!;
                    setSelectedBuildingDetail(b);
                  }}
                  className="group relative flex flex-col items-center justify-center rounded-2xl border-2 border-emerald-500/50 bg-emerald-950/60 p-5 text-center transition-all hover:border-emerald-400 hover:bg-emerald-900/70 hover:scale-105 shadow-lg shadow-emerald-500/10"
                >
                  <div className="absolute -top-3 rounded-full bg-emerald-600 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                    {locale === 'km' ? 'អគារ STEM (វិស្វកម្ម)' : 'STEM Complex'}
                  </div>
                  <Sparkles className="h-10 w-10 text-emerald-400 group-hover:scale-110 transition-transform mb-2" />
                  <div className="text-sm font-black text-white">STEM-201 • STEM-305</div>
                  <div className="text-xs text-emerald-300 mt-1">
                    {locale === 'km' ? 'Smart Classroom & Maker Space' : 'Smart Classes & Robotics'}
                  </div>
                  <div className="mt-3 text-[10px] text-slate-400 bg-slate-800/80 px-2 py-1 rounded-md">
                    {locale === 'km' ? '៥ ជាន់ • បរិវេណខាងលិច' : '5 Floors • West Wing'}
                  </div>
                </button>
              </div>

              {/* Bottom Row: IFL Complex & Business Hall */}
              <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    const b = mockBuildings.find(b => b.code === 'BLD-IFL')!;
                    setSelectedBuildingDetail(b);
                  }}
                  className="flex items-center gap-3 rounded-xl border border-purple-500/40 bg-purple-950/50 p-3 hover:bg-purple-900/60 text-left transition-all"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-purple-600 text-white">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">
                      {locale === 'km' ? 'វិទ្យាស្ថានភាសាបរទេស (IFL - អគារ E)' : 'Institute of Foreign Languages (IFL - E)'}
                    </div>
                    <div className="text-[10px] text-purple-300">
                      {locale === 'km' ? 'បន្ទប់ IFL-E2 • ផ្លូវកម្ពុជាក្រោម ទួលគោក' : 'Room IFL-E2 • Toul Kork Campus'}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const b = mockBuildings.find(b => b.code === 'BLD-BIZ')!;
                    setSelectedBuildingDetail(b);
                  }}
                  className="flex items-center gap-3 rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 hover:bg-rose-900/60 text-left transition-all"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-600 text-white">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">
                      {locale === 'km' ? 'អគារពាណិជ្ជកម្ម & សេដ្ឋកិច្ច (Faculty of Business)' : 'Faculty of Business & Economics (BLD-F)'}
                    </div>
                    <div className="text-[10px] text-rose-300">
                      {locale === 'km' ? 'បន្ទប់ Biz-405 • ច្រកចូលទី ២ មហាវិថីរុស្ស៊ី' : 'Room Biz-405 • Gate 2 Russian Blvd'}
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: ROOM DETAILS & AMENITIES */}
      {selectedRoomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            {/* Close button */}
            <button
              onClick={() => setSelectedRoomModal(null)}
              className="absolute right-5 top-5 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Room Header */}
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/20">
                <MapPin className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-blue-100 px-2.5 py-0.5 text-xs font-black text-blue-700">
                    {selectedRoomModal.roomCode}
                  </span>
                  <span className="text-xs font-bold text-slate-400">
                    {selectedRoomModal.roomDetails?.capacity || 45} {locale === 'km' ? 'កៅអី' : 'Seats'}
                  </span>
                </div>
                <h3 className="mt-0.5 text-lg font-black text-slate-900">
                  {selectedRoomModal.building.nameKhmer}
                </h3>
              </div>
            </div>

            <div className="mt-5 space-y-4 text-xs">
              {/* Floor & Location */}
              <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100 space-y-2">
                <div className="flex justify-between">
                  <span className="font-bold text-slate-500">{locale === 'km' ? 'ទីតាំងជាន់៖' : 'Floor Level:'}</span>
                  <span className="font-black text-slate-800">
                    {selectedRoomModal.roomDetails?.floor || 'ជាន់ទី ៣ (Floor 3)'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-slate-500">{locale === 'km' ? 'ប្រភេទបន្ទប់៖' : 'Room Type:'}</span>
                  <span className="font-black text-blue-600">
                    {selectedRoomModal.roomDetails?.type === 'Lab' ? 'មន្ទីរពិសោធន៍កុំព្យូទ័រ (Computer Lab)' : 'សាលបង្រៀនទ្រឹស្តី (Lecture Hall)'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-slate-500">{locale === 'km' ? 'បរិវេណ៖' : 'Campus Area:'}</span>
                  <span className="font-medium text-slate-700">
                    {selectedRoomModal.building.locationKhmer}
                  </span>
                </div>
              </div>

              {/* Room Equipment & Amenities */}
              <div>
                <h4 className="font-bold text-slate-700 mb-2 uppercase text-[10px] tracking-wider">
                  {locale === 'km' ? 'បរិក្ខារបំពាក់ក្នុងបន្ទប់' : 'In-Room Amenities & Technology'}
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  {(selectedRoomModal.roomDetails?.features || ['4K Laser Projector', 'AC Inverter', 'High-Speed Wi-Fi', 'Audio System']).map((feat, idx) => (
                    <div key={idx} className="flex items-center gap-2 rounded-xl bg-slate-100 p-2.5 text-slate-700 font-semibold">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Walking Directions */}
              <div>
                <h4 className="font-bold text-slate-700 mb-1.5 uppercase text-[10px] tracking-wider">
                  {locale === 'km' ? 'ទិសដៅដើរទៅកាន់បន្ទប់' : 'Walking Guidance'}
                </h4>
                <p className="rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-slate-700 leading-relaxed text-[11px]">
                  {locale === 'km' ? selectedRoomModal.building.directionsKhmer : selectedRoomModal.building.directionsEnglish}
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                onClick={() => {
                  setSelectedBuildingDetail(selectedRoomModal.building);
                  setSelectedRoomModal(null);
                }}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {locale === 'km' ? 'ព័ត៌មានអគារ' : 'View Building'}
              </button>
              <button
                onClick={() => setSelectedRoomModal(null)}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700"
              >
                {locale === 'km' ? 'យល់ព្រម (Close)' : 'Got it'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: BUILDING FULL DETAILS */}
      {selectedBuildingDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-2xl">
            <button
              onClick={() => setSelectedBuildingDetail(null)}
              className="absolute right-5 top-5 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-blue-600 px-3 py-1 text-xs font-black text-white">
                {selectedBuildingDetail.badge}
              </span>
              <h2 className="text-xl font-black text-slate-900">
                {locale === 'km' ? selectedBuildingDetail.nameKhmer : selectedBuildingDetail.nameEnglish}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {locale === 'km' ? selectedBuildingDetail.nameEnglish : selectedBuildingDetail.nameKhmer}
            </p>

            <div className="mt-6 space-y-5 text-xs">
              <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100 space-y-2">
                <div className="font-bold text-slate-700 uppercase text-[10px] tracking-wider">
                  {locale === 'km' ? 'ព័ត៌មានទូទៅនៃអគារ' : 'Building Overview'}
                </div>
                <p className="text-slate-600 leading-relaxed text-xs">
                  {locale === 'km' ? selectedBuildingDetail.descriptionKhmer : selectedBuildingDetail.descriptionEnglish}
                </p>
                <div className="pt-2 flex flex-wrap gap-4 text-slate-600 border-t border-slate-200/60">
                  <span>🏢 {selectedBuildingDetail.floorsCount} {locale === 'km' ? 'ជាន់' : 'Floors'}</span>
                  <span>🚪 {selectedBuildingDetail.totalRooms} {locale === 'km' ? 'បន្ទប់សរុប' : 'Total Rooms'}</span>
                  <span>📍 {locale === 'km' ? selectedBuildingDetail.locationKhmer : selectedBuildingDetail.locationEnglish}</span>
                </div>
              </div>

              {/* Offices in this Building */}
              <div>
                <h4 className="font-bold text-slate-800 mb-2 uppercase text-[10px] tracking-wider">
                  {locale === 'km' ? 'ការិយាល័យ & ដេប៉ាតឺម៉ង់ក្នុងអគារនេះ' : 'Departments & Administrative Offices'}
                </h4>
                <div className="space-y-1.5">
                  {(locale === 'km' ? selectedBuildingDetail.officesKhmer : selectedBuildingDetail.officesEnglish).map((office, idx) => (
                    <div key={idx} className="flex items-center gap-2 rounded-xl bg-blue-50/60 p-2.5 text-blue-900 font-semibold border border-blue-100">
                      <Building2 className="h-4 w-4 text-blue-600 shrink-0" />
                      <span>{office}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Rooms in this Building */}
              <div>
                <h4 className="font-bold text-slate-800 mb-2 uppercase text-[10px] tracking-wider">
                  {locale === 'km' ? 'បញ្ជីបន្ទប់សិក្សា និងសមត្ថភាព' : 'Lecture Rooms & Capacities'}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedBuildingDetail.rooms.map((room) => (
                    <div key={room.code} className="rounded-xl border border-slate-200 p-3 bg-white shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-sm text-blue-600">{room.code}</span>
                        <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                          {room.capacity} seats
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">{room.floor}</div>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {room.features.map((f, i) => (
                          <span key={i} className="text-[9px] bg-slate-50 text-slate-600 px-1.5 py-0.5 rounded border border-slate-100">
                            {f}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
              <button
                onClick={() => setSelectedBuildingDetail(null)}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700"
              >
                {locale === 'km' ? 'បិទ (Close)' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: OFFICIAL PRINT TIMETABLE SLIP */}
      {isPrintSlipOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
          <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-2xl text-slate-900 print:m-0 print:p-0 print:shadow-none">
            {/* Action Bar (Hidden on print) */}
            <div className="no-print flex items-center justify-between pb-6 border-b border-slate-200 mb-6">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                <Printer className="h-4 w-4 text-blue-600" />
                <span>{locale === 'km' ? 'ទម្រង់បោះពុម្ពកាលវិភាគផ្លូវការ' : 'Official Printable Timetable Slip'}</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700"
                >
                  <Printer className="h-4 w-4" />
                  <span>{locale === 'km' ? 'បញ្ជាបោះពុម្ព (Print Now)' : 'Print Now'}</span>
                </button>
                <button
                  onClick={() => setIsPrintSlipOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  {locale === 'km' ? 'បិទ (Close)' : 'Close'}
                </button>
              </div>
            </div>

            {/* OFFICIAL DOCUMENT HEADER */}
            <div className="text-center pb-6 border-b-2 border-slate-800">
              <div className="text-xs font-bold uppercase tracking-widest text-slate-600">
                ព្រះរាជាណាចក្រកម្ពុជា • ជាតិ សាសនា ព្រះមហាក្សត្រ
              </div>
              <div className="text-[11px] text-slate-500">
                KINGDOM OF CAMBODIA • NATION RELIGION KING
              </div>
              <div className="my-2 flex justify-center">
                <div className="h-12 w-12 rounded-full border-2 border-blue-600 flex items-center justify-center text-blue-700 font-black text-xl">
                  🏫
                </div>
              </div>
              <h2 className="text-lg font-black text-slate-900">
                វិទ្យាល័យ (HIGH SCHOOL)
              </h2>
              <div className="text-xs font-bold text-blue-700">
                {currentStudent.facultyKhmer} — {currentStudent.facultyEnglish}
              </div>
              <h3 className="mt-3 text-base font-black tracking-tight text-slate-800 uppercase underline decoration-2 underline-offset-4">
                កាលវិភាគបង្រៀន & បន្ទប់សិក្សាផ្លូវការ (OFFICIAL STUDENT LECTURE SCHEDULE)
              </h3>
              <p className="text-[11px] text-slate-500 mt-1">
                ឆ្នាំសិក្សា {currentStudent.academicYear} • {currentStudent.termKhmer}
              </p>
            </div>

            {/* Student Metadata Box */}
            <div className="my-6 grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl border border-slate-300 bg-slate-50/70 text-xs">
              <div>
                <span className="text-[10px] text-slate-500 uppercase font-bold block">អត្តលេខនិស្សិត (ID):</span>
                <span className="font-black text-slate-900">{currentStudent.admissionNo}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 uppercase font-bold block">ឈ្មោះនិស្សិត (Name):</span>
                <span className="font-black text-slate-900">{currentStudent.nameKhmer} ({currentStudent.nameEnglish})</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 uppercase font-bold block">ជំនាន់/ក្រុម (Cohort):</span>
                <span className="font-black text-blue-700">{currentStudent.cohort}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 uppercase font-bold block">ម៉ោងសិក្សាសរុប (Weekly Hours):</span>
                <span className="font-black text-emerald-700">{currentStudent.totalCredits} ម៉ោង/សប្តាហ៍</span>
              </div>
            </div>

            {/* Timetable Table */}
            <div className="overflow-hidden rounded-xl border border-slate-300">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-[11px] font-black text-slate-800">
                    <th className="p-2.5 border-r border-slate-300">ថ្ងៃសិក្សា (Day)</th>
                    <th className="p-2.5 border-r border-slate-300">ម៉ោង (Time)</th>
                    <th className="p-2.5 border-r border-slate-300">កូដ & មុខវិជ្ជា (Subject Title)</th>
                    <th className="p-2.5 border-r border-slate-300">រយៈពេល</th>
                    <th className="p-2.5 border-r border-slate-300">គ្រូបង្រៀន (Teacher)</th>
                    <th className="p-2.5 border-r border-slate-300">បន្ទប់ (Room)</th>
                    <th className="p-2.5">អគារ & ជាន់ (Building & Floor)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {activeSchedule.map((session, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="p-2.5 font-bold border-r border-slate-200 text-blue-700">
                        {daysList.find(d => d.key === session.dayOfWeek)?.km} ({session.dayOfWeek})
                      </td>
                      <td className="p-2.5 font-semibold border-r border-slate-200 whitespace-nowrap">
                        {session.startTime} - {session.endTime}
                      </td>
                      <td className="p-2.5 border-r border-slate-200">
                        <span className="font-bold text-slate-900">{session.courseCode}:</span> {session.courseKhmer}
                      </td>
                      <td className="p-2.5 text-center font-bold border-r border-slate-200">
                        ៥០ នាទី
                      </td>
                      <td className="p-2.5 border-r border-slate-200">
                        {session.lecturerKhmer}
                      </td>
                      <td className="p-2.5 font-black border-r border-slate-200 text-blue-700">
                        {session.roomCode}
                      </td>
                      <td className="p-2.5 font-semibold text-slate-700">
                        {session.buildingNameKhmer} ({session.floorKhmer})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Campus Room Reference Guide */}
            <div className="mt-6 rounded-xl border border-slate-200 p-4 bg-slate-50 text-[11px] text-slate-600">
              <div className="font-bold text-slate-800 mb-1">កំណត់សម្គាល់ទីតាំងអគារសិក្សា (Campus Buildings Location Guide):</div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 list-disc list-inside">
                <li><strong>អគារ A៖</strong> បរិវេណកណ្តាល ទល់មុខបណ្ណាល័យ (បន្ទប់ Hall-302, Hall-105)</li>
                <li><strong>អគារ STEM៖</strong> បរិវេណខាងលិច ជាប់មជ្ឈមណ្ឌលនវានុវត្តន៍ (បន្ទប់ STEM-201, STEM-305)</li>
                <li><strong>អគារ Lab កុំព្យូទ័រ៖</strong> អគារ C ជិតអាហារដ្ឋាន (បន្ទប់ Lab-104, Lab-208)</li>
                <li><strong>អគារ IFL៖</strong> វិទ្យាស្ថានភាសាបរទេស ទួលគោក (បន្ទប់ IFL-E2)</li>
              </ul>
            </div>

            {/* Signatures */}
            <div className="mt-10 grid grid-cols-2 text-center text-xs pt-4">
              <div>
                <p className="font-bold text-slate-700">ប្រធានដេប៉ាតឺម៉ង់ / ទីប្រឹក្សា</p>
                <p className="text-[10px] text-slate-400 mt-0.5">Head of Department</p>
                <div className="h-16" />
                <p className="font-bold text-slate-900">{currentStudent.advisorKhmer}</p>
              </div>

              <div>
                <p className="font-bold text-slate-700">ការិយាល័យសិក្សា វិទ្យាល័យ</p>
                <p className="text-[10px] text-slate-400 mt-0.5">Office of Academic Affairs</p>
                <div className="h-16 flex items-center justify-center">
                  <div className="rounded-full border-2 border-dashed border-red-500/50 px-3 py-1 text-[10px] font-bold text-red-600">
                    HIGH SCHOOL OFFICIAL SEAL
                  </div>
                </div>
                <p className="font-bold text-slate-900">វិទ្យាល័យ</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
