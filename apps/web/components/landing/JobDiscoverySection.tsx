import Image from "next/image";

const jobs = [
  {
    company: "Atlassian",
    logo: "/logos/atlassian.svg",
    role: "Software Engineer",
    location: "Bengaluru · Hybrid · Entry level",
    match: 91,
    skills: ["Python", "React", "SQL"],
  },
  {
    company: "Razorpay",
    logo: "/logos/razorpay.svg",
    role: "Python Developer",
    location: "Remote · India · Full-time",
    match: 87,
    skills: ["Python", "Django", "APIs"],
  },
  {
    company: "Microsoft",
    logo: "/logos/microsoft.svg",
    role: "Software Engineer I",
    location: "Hyderabad · Onsite · Full-time",
    match: 84,
    skills: ["Python", "Data structures"],
  },
];

export default function JobDiscoverySection() {
  return (
    <section id="jobs" className="bg-[#F4F7FC] px-8 py-10">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col justify-between gap-5 border-b border-[#DDE5F0] pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4F46E5]">
              JOB DISCOVERY
            </p>
            <h2 className="mt-3 max-w-2xl text-[28px] font-semibold leading-tight tracking-tight text-[#0F172A]">
              Find roles that fit your goals and current evidence.
            </h2>
            <p className="mt-2 text-[13px] text-[#64748B]">
              Example listings show how matched and missing skills will appear once live job data is connected.
            </p>
          </div>
          <span className="shrink-0 text-xs font-semibold text-[#4F46E5]">
            Product preview <span aria-hidden="true">↗</span>
          </span>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {jobs.map((job) => (
            <article
              key={job.company}
              className="group flex min-h-56 flex-col rounded-2xl border border-[#DFE6F0] bg-white p-5 shadow-[0_4px_14px_rgba(15,23,42,0.025)] transition-all duration-200 hover:-translate-y-1 hover:border-[#B9C5F8] hover:shadow-[0_16px_36px_rgba(79,70,229,0.10)]"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E8EDF5] bg-white p-2.5">
                  <Image
                    src={job.logo}
                    alt={`${job.company} logo`}
                    width={36}
                    height={36}
                    className="h-full w-full object-contain"
                  />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#0F172A]">
                    {job.company}
                  </p>
                  <p className="mt-1 text-[10px] text-[#64748B]">
                    Example role
                  </p>
                </div>
                <span className="ml-auto rounded-full bg-[#F0FDF4] px-2.5 py-1 text-[10px] font-semibold text-[#15803D]">
                  {job.match}% sample fit
                </span>
              </div>
              <p className="mt-5 text-[15px] font-semibold tracking-tight text-[#0F172A]">
                {job.role}
              </p>
              <p className="mt-1.5 text-[11px] text-[#64748B]">
                {job.location}
              </p>
              <div className="mt-4 h-1 overflow-hidden rounded-full bg-[#E8EDF5]">
                <div
                  className="h-full rounded-full bg-[#4F46E5]"
                  style={{ width: `${job.match}%` }}
                />
              </div>
              <p className="mt-4 text-[9px] font-bold uppercase tracking-[0.12em] text-[#94A3B8]">
                Matching skills
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {job.skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-md bg-[#F1F5F9] px-2 py-1 text-[10px] font-medium text-[#475569]"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
