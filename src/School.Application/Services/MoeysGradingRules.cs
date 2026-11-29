using School.Domain.Entities;

namespace School.Application.Services;

/// <summary>
/// Official Cambodian MoEYS (ក្រសួងអប់រំ យុវជន និងកីឡា) per-subject maximum scores
/// and grading rules for Lower Secondary (Grades 7-9) and Upper Secondary (Grades 10-12).
/// </summary>
public static class MoeysGradingRules
{
    public static decimal GetMaxScore(SchoolClass? cls, string subjectCode)
    {
        var label = cls != null ? $"{cls.Name} {cls.GradeLevel}" : string.Empty;
        var code = (subjectCode ?? string.Empty).Trim().ToUpperInvariant();

        // Grade 11 & 12 Social Science Track (500-point BACII scale: Khmer 125, Hist/Geo/Civ/Math 75, Earth/Eng 50)
        if ((label.Contains("12") || label.Contains("១២") || label.Contains("11") || label.Contains("១១")) &&
            (label.Contains("Soc", StringComparison.OrdinalIgnoreCase) || label.Contains("សង្គម")))
        {
            return code switch
            {
                "KHM12" => 125m,
                "HIST12" or "GEO12" or "CIV12" or "MATH12" => 75m,
                "ES12" or "ENG12" or "ICT12" or "PE712" => 50m,
                _ => 50m
            };
        }

        // Grade 11 & 12 Science Track (500-point BACII scale: Math 125, Phys/Chem/Bio/Khmer 75, Hist/Eng 50)
        if (label.Contains("12") || label.Contains("១២") || label.Contains("11") || label.Contains("១១"))
        {
            return code switch
            {
                "MATH12" => 125m,
                "PHYS12" or "CHEM12" or "BIO12" or "KHM12" => 75m,
                "HIST12" or "GEO12" or "CIV12" or "ES12" or "ENG12" or "ICT12" or "PE712" => 50m,
                _ => 50m
            };
        }

        // Grade 10 Foundation
        if (label.Contains("10") || label.Contains("១០"))
        {
            return code switch
            {
                "KHM12" or "MATH12" => 100m,
                "PHYS12" or "CHEM12" or "BIO12" => 75m,
                _ => 50m
            };
        }

        // Grade 9 (Lower Secondary Diploma Prep) - every subject separated (Khmer/Math 100, Sciences/Social/Electives 50)
        if (label.Contains("9") || label.Contains("៩"))
        {
            return code switch
            {
                "KHM09" or "MATH09" => 100m,
                _ => 50m
            };
        }

        // Grades 7 & 8 (Lower Secondary) - every subject separated (Khmer/Math 100, Sciences/Social/Electives 50)
        return code switch
        {
            "KHM09" or "MATH09" => 100m,
            _ => 50m
        };
    }

    public static string GetGradingRuleLabel(SchoolClass? cls)
    {
        var label = cls != null ? $"{cls.Name} {cls.GradeLevel}" : string.Empty;
        if (label.Contains("12") || label.Contains("១២"))
        {
            if (label.Contains("Soc", StringComparison.OrdinalIgnoreCase) || label.Contains("សង្គម"))
                return "គោលការណ៍បាក់ឌុប ទី១២ សង្គម (ខ្មែរ ១២៥ • ប្រវត្តិ/ភូមិ/ពលរដ្ឋ/គណិត ៧៥ • ផែនដី/អង់គ្លេស ៥០)";
            return "គោលការណ៍បាក់ឌុប ទី១២ វិទ្យាសាស្ត្រ (គណិត ១២៥ • រូប/គីមី/ជីវ/ខ្មែរ ៧៥ • ប្រវត្តិ/អង់គ្លេស ៥០)";
        }
        if (label.Contains("11") || label.Contains("១១"))
        {
            return label.Contains("Soc", StringComparison.OrdinalIgnoreCase) || label.Contains("សង្គម")
                ? "គោលការណ៍វិទ្យាល័យ ទី១១ សង្គម (ខ្មែរ ១២៥ • ប្រវត្តិ/ភូមិ/ពលរដ្ឋ/គណិត ៧៥ • ផែនដី/អង់គ្លេស ៥០)"
                : "គោលការណ៍វិទ្យាល័យ ទី១១ វិទ្យាសាស្ត្រ (គណិត ១២៥ • រូប/គីមី/ជីវ/ខ្មែរ ៧៥ • ប្រវត្តិ/អង់គ្លេស ៥០)";
        }
        if (label.Contains("10") || label.Contains("១០"))
        {
            return "គោលការណ៍វិទ្យាល័យ ទី១០ មូលដ្ឋានទូទៅ (ខ្មែរ/គណិត ១០០ • រូប/គីមី/ជីវ ៧៥ • ប្រវត្តិ/ភូមិ/ពលរដ្ឋ/ផែនដី/អង់គ្លេស ៥០)";
        }
        if (label.Contains("9") || label.Contains("៩"))
        {
            return "គោលការណ៍អនុវិទ្យាល័យ ទី៩ ត្រៀមឌីប្លូម (ខ្មែរ/គណិត ១០០ • រូប/គីមី/ជីវ/ផែនដី/ប្រវត្តិ/ភូមិ/ពលរដ្ឋ/អង់គ្លេស/ICT/កីឡា ៥០)";
        }
        return "គោលការណ៍អនុវិទ្យាល័យ ទី៧-៨ (ខ្មែរ/គណិត ១០០ • រូប/គីមី/ជីវ/ផែនដី/ប្រវត្តិ/ភូមិ/ពលរដ្ឋ/អង់គ្លេស/ICT/កីឡា ៥០)";
    }
}
