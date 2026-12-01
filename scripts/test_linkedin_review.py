import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

spec = importlib.util.spec_from_file_location("review", Path(__file__).with_name("linkedin-review.py"))
review = importlib.util.module_from_spec(spec)
spec.loader.exec_module(review)

CSV = 'Application Date,Company Name,Job Title,Job Url\n"11/1/26, 9:00 AM",Acme,"Frontend,\nEngineer",https://www.linkedin.com/jobs/view/123/\n'

class ArchiveTests(unittest.TestCase):
    def test_csv_preamble_bom_multiline_and_bad_fields(self):
        self.assertEqual(review.rows(CSV, "Job Url")[0]["Job Title"], "Frontend,\nEngineer")
        self.assertEqual(review.rows('\ufeffNotes:\nOnly opted-in contacts\n\nFirst Name,URL\nAhmad,https://linkedin.com/in/a\n', 'First Name')[0]['First Name'], 'Ahmad')
        with self.assertRaises(ValueError):
            review.rows('Job Url,Name\nx,y,z', 'Job Url')
        with self.assertRaises(ValueError):
            review.rows('Job Url,Job Url\nx,y', 'Job Url')

    def test_url_identity(self):
        self.assertEqual(review.job_id('http://uk.linkedin.com/jobs/view/senior-fe-123/?x=1'), '123')
        self.assertEqual(review.job_id('https://linkedin.com/jobs/search/?currentJobId=123'), '123')
        self.assertIsNone(review.job_id('https://linkedin.com.evil.test/jobs/view/123'))
        self.assertEqual(review.person_key('https://www.linkedin.com/in/Ahmad/?trk=x'), 'ahmad')

    def test_zip_allowlist_split_files_and_preserve_outcomes(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)
            archive = path / 'archive.zip'
            with zipfile.ZipFile(archive, 'w') as output:
                output.writestr('Job Applications.csv', CSV)
                output.writestr('Job Applications_1.csv', CSV.replace('/123/', '/456/'))
                output.writestr('Private_identity_asset.csv', 'malformed private data')
                output.writestr('__MACOSX/Job Applications.csv', 'metadata')
            local = {'applications': [{'id':'existing','jobUrl':'https://linkedin.com/jobs/view/123','company':'Acme','status':'Rejected'}]}
            tracker = path / 'applications.json'
            tracker.write_text(json.dumps(local))
            before = tracker.read_bytes()
            files = review.read_export(archive)
            self.assertEqual(len(files), 2)
            result = review.review(path, files, company='Acme')
            self.assertEqual(result['exactMatchedArchiveRows'], 1)
            self.assertEqual(result['unmatchedArchiveRows'], 1)
            self.assertEqual(result['localCompanyMatches'][0]['status'], 'Rejected')
            self.assertEqual(tracker.read_bytes(), before)
            with zipfile.ZipFile(archive, 'a') as output:
                output.writestr('nested/Job Applications.csv', CSV)
            with self.assertRaisesRegex(ValueError, 'duplicate'):
                review.read_export(archive)

    def test_person_includes_both_sides_but_not_unrelated_threads(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)
            (path / 'applications.json').write_text('{"applications":[]}')
            files = {'Job Applications.csv':CSV, 'messages.csv':'CONVERSATION ID,SENDER PROFILE URL,RECIPIENT PROFILE URLS,CONTENT\na,https://linkedin.com/in/recruiter,https://linkedin.com/in/me,Hello\na,https://linkedin.com/in/me,https://linkedin.com/in/recruiter,Reply\nb,https://linkedin.com/in/other,https://linkedin.com/in/me,Private\n'}
            result = review.review(path, files, person='https://www.linkedin.com/in/Recruiter/')
            self.assertEqual([m['CONTENT'] for m in result['conversationMessages']], ['Hello','Reply'])

if __name__ == '__main__':
    unittest.main()
