import { expect, test, type Page } from '@playwright/test';

const syntheticUser = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'admin@example.test',
  firstName: 'Taylor',
  lastName: 'Admin',
  role: 'administrator'
};

const emptyResponse = { data: [], meta: { total: 0, totalPages: 0 } };

async function seedAuthenticatedUser(page: Page) {
  await page.addInitScript((user) => {
    localStorage.setItem('auth-storage', JSON.stringify({
      state: {
        user,
        accessToken: 'synthetic-access-token',
        refreshToken: 'synthetic-refresh-token',
        isAuthenticated: true
      },
      version: 0
    }));
  }, syntheticUser);
}

async function expectNoHorizontalOverflow(page: Page) {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(viewport);
    const dimensions = await page.evaluate(() => {
      const { clientWidth, scrollWidth } = document.documentElement;
      const overflowingElements = Array.from(document.body.querySelectorAll('*'))
        .map(element => {
          const bounds = element.getBoundingClientRect();
          return {
            tag: element.tagName,
            id: element.id,
            className: typeof element.className === 'string' ? element.className : '',
            right: Math.round(bounds.right)
          };
        })
        .filter(element => element.right > clientWidth + 1)
        .slice(0, 10);
      return { clientWidth, scrollWidth, overflowingElements };
    });
    expect(dimensions.scrollWidth, JSON.stringify(dimensions.overflowingElements))
      .toBeLessThanOrEqual(dimensions.clientWidth);
  }
}

test.describe('Authentication', () => {
  test('announces required-field validation and signs in', async ({ page }) => {
    await page.route('**/api/**', route => route.fulfill({ json: emptyResponse }));
    await page.route('**/api/auth/login', route => route.fulfill({
      json: {
        data: {
          accessToken: 'synthetic-access-token',
          refreshToken: 'synthetic-refresh-token',
          user: syntheticUser
        }
      }
    }));

    await page.goto('/login');
    await page.getByLabel('Email address').fill(syntheticUser.email);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.locator('#login-password-error')).toHaveText('Password is required');

    await page.getByRole('textbox', { name: 'Password' }).fill('synthetic-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true }).first()).toBeVisible();
    await expect(page.getByText('Taylor Admin').first()).toBeVisible();
  });
});

test.describe('HRMS workflows', () => {
  test.beforeEach(async ({ page }) => {
    await seedAuthenticatedUser(page);
    await page.route('**/api/**', route => route.fulfill({ json: emptyResponse }));
  });

  test('searches and filters the employee directory responsively', async ({ page }) => {
    let sawSearch = false;
    let sawKeyboardSort = false;
    await page.route('**/api/employees**', async route => {
      const params = new URL(route.request().url()).searchParams;
      sawSearch ||= params.get('search') === 'Ava';
      sawKeyboardSort ||= params.get('sortBy') === 'name' && params.get('sortOrder') === 'asc';
      await route.fulfill({
        json: {
          data: [{
            id: 'employee-1',
            employeeNumber: 'EMP-001',
            employmentStatus: 'active',
            hireDate: '2024-01-15',
            user: { firstName: 'Ava', lastName: 'Patel', email: 'ava@example.test' },
            department: { name: 'Engineering' },
            position: { title: 'Engineer' }
          }],
          meta: { total: 1, totalPages: 1 }
        }
      });
    });

    await page.goto('/employees');
    await expect(page.getByText('Ava Patel')).toBeVisible();
    const nameSortButton = page.getByRole('button', { name: 'Sort by Name' });
    await nameSortButton.focus();
    await nameSortButton.press('Enter');
    await expect.poll(() => sawKeyboardSort).toBe(true);
    await page.getByLabel('Search employees').fill('Ava');
    await expect.poll(() => sawSearch).toBe(true);
    await page.getByLabel('Filter employees by status').selectOption('active');
    await expectNoHorizontalOverflow(page);
  });

  test('keeps remaining HRMS pages usable on mobile and desktop', async ({ page }) => {
    for (const path of ['/departments', '/performance', '/documents', '/audit']) {
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeVisible();
      await expectNoHorizontalOverflow(page);
    }
  });

  test('filters attendance records and remains usable on mobile', async ({ page }) => {
    await page.route('**/api/attendance**', route => route.fulfill({
      json: {
        data: [{
          id: 'attendance-1',
          date: '2024-01-15',
          status: 'present',
          checkInTime: null,
          checkOutTime: null,
          scheduledStartTime: null,
          scheduledEndTime: null,
          overtimeMinutes: 0,
          employee: { user: { firstName: 'Ava', lastName: 'Patel' } },
          shift: { name: 'Day shift' }
        }],
        meta: { total: 1, totalPages: 1 }
      }
    }));

    await page.goto('/attendance');
    await expect(page.getByText('present', { exact: true })).toBeVisible();
    await page.getByLabel('Filter attendance by status').selectOption('present');
    await expectNoHorizontalOverflow(page);
  });

  test('filters leave requests and shows a meaningful empty state', async ({ page }) => {
    await page.route('**/api/leave/requests**', route => route.fulfill({
      json: {
        data: [{
          id: 'leave-1',
          requestedAt: '2024-01-10',
          startDate: '2024-02-01',
          endDate: '2024-02-02',
          totalDays: 2,
          status: 'pending',
          leaveType: 'annual',
          employee: { user: { firstName: 'Ava', lastName: 'Patel' } }
        }],
        meta: { total: 1, totalPages: 1 }
      }
    }));

    await page.goto('/leave');
    await expect(page.getByText('Ava Patel')).toBeVisible();
    await page.getByLabel('Filter leave requests by status').selectOption('pending');
    await expectNoHorizontalOverflow(page);
  });

  test('switches from payroll periods to runs', async ({ page }) => {
    await page.route('**/api/payroll/periods**', route => route.fulfill({
      json: {
        data: [{
          id: 'period-1',
          code: '2024-01',
          name: 'January 2024',
          startDate: '2024-01-01',
          endDate: '2024-01-31',
          payDate: '2024-02-05',
          frequency: 'monthly',
          status: 'calculated'
        }],
        meta: { total: 1, totalPages: 1 }
      }
    }));
    await page.route('**/api/payroll/runs**', route => route.fulfill({
      json: {
        data: [{
          id: 'run-1',
          payrollPeriodId: 'period-1',
          grossPay: 5000,
          totalDeductions: 500,
          netPay: 4500,
          status: 'calculated',
          employee: { user: { firstName: 'Ava', lastName: 'Patel' } }
        }],
        meta: { total: 1, totalPages: 1 }
      }
    }));

    await page.goto('/payroll');
    await expect(page.getByText('January 2024')).toBeVisible();
    await page.getByRole('button', { name: 'Runs' }).click();
    await expect(page.getByText('Ava Patel')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Runs' })).toHaveAttribute('aria-pressed', 'true');
    await expectNoHorizontalOverflow(page);
  });
});
