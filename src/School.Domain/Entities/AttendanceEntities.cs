using School.Domain.Enums;

namespace School.Domain.Entities;

public class AttendanceRecord : BaseEntity
{
    public long StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public long ClassId { get; set; }
    public SchoolClass Class { get; set; } = null!;
    public DateTime AttendanceDate { get; set; }
    public AttendanceStatus Status { get; set; } = AttendanceStatus.Present;
    public string? Remarks { get; set; }
    public long? RecordedByUserId { get; set; }
    public User? RecordedByUser { get; set; }
}

public class AttendanceSessionLog : BaseEntity
{
    public long StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public long ClassId { get; set; }
    public SchoolClass Class { get; set; } = null!;
    public DateTime AttendanceDate { get; set; }
    public AttendanceStatus Status { get; set; } = AttendanceStatus.Present;
    public long? RecordedByUserId { get; set; }
}
