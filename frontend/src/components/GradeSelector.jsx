const GRADES = ["Class 3", "Class 4", "Class 5", "Class 6", "Class 7", "Class 8", "Class 9", "Class 10", "Class 11", "Class 12"];

export default function GradeSelector({ value, onChange }) {
  return (
    <div className="flex items-center gap-3">
      <label htmlFor="grade-select" className="text-green-400 font-display font-semibold text-sm uppercase tracking-wider">
        Grade:
      </label>
      <select
        id="grade-select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-board border border-green-800 text-chalk font-display font-semibold px-4 py-2 rounded-xl focus:outline-none focus:border-saffron-500 transition-colors cursor-pointer"
      >
        {GRADES.map((g) => (
          <option key={g} value={g}>{g}</option>
        ))}
      </select>
    </div>
  );
}
