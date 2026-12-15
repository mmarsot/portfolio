/**
 * The try-it box's made-up examples, by the key their button names in
 * data-example. Every name, number and key in them is fake or a documented
 * test value.
 */
export const examples = {
  "example-customer": `Hi, can you draft a polite reply to this customer?

"Hello, I was charged twice for order 48213. Please refund my account FR76 3000 6000 0112 3456 7890 189. You can call me on 06 12 34 56 78 or write to camille.martin@example.com. Thanks, Camille, 8 rue des Lilas, 69003 Lyon."`,
  "example-code": `Why does this script fail with a 403?

import boto3
s3 = boto3.client("s3", aws_access_key_id="AKIAIOSFODNN7EXAMPLE",
    aws_secret_access_key="wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY")
s3.download_file("reports", "q3.csv", "/tmp/q3.csv")
# alerts go to ops-team@example.org, server 10.20.30.40`,
  "example-payroll": `Summarise this onboarding note for the payroll team:

New hire: Jordan Lee, born 02/11/1990. Social Security number 123-45-6789, card 4111 1111 1111 1111 for travel expenses. Home: 15 avenue Victor Hugo, 33000 Bordeaux. Phone +1 (555) 010-4477.`,
};
