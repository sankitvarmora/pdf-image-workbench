// Package storage keeps job files in S3-compatible storage.
package storage

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"mime"
	"net/url"
	"strings"
	"time"

	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
)

// Store is what the service needs from its storage.
type Store interface {
	Put(ctx context.Context, key string, content io.Reader, size int64, contentType string) error
	Get(ctx context.Context, key string, to io.Writer) error
	// List returns every key that starts with the prefix.
	List(ctx context.Context, prefix string) ([]string, error)
	// Usage adds up the files whose key starts with the prefix.
	Usage(ctx context.Context, prefix string) (Usage, error)
	// Delete removes the keys. A key that doesn't exist is not an error.
	Delete(ctx context.Context, keys []string) error
	// SignedURL lets anyone who has it download the file, under this name, until it ends.
	SignedURL(ctx context.Context, key, fileName string, ttl time.Duration) (string, error)
}

// Usage is how much space files take.
type Usage struct {
	Files int64 `json:"files"`
	Bytes int64 `json:"bytes"`
}

// DeletePrefix removes every file whose key starts with the prefix.
func DeletePrefix(ctx context.Context, store Store, prefix string) error {
	keys, err := store.List(ctx, prefix)
	if err != nil {
		return err
	}
	return store.Delete(ctx, keys)
}

// S3 is a Store for any S3-compatible service.
type S3 struct {
	client *minio.Client
	signer *minio.Client
	bucket string
}

// NewS3 connects to the storage. It makes the bucket if the config says so.
func NewS3(ctx context.Context, cfg config.S3) (*S3, error) {
	client, err := newClient(cfg, cfg.Endpoint)
	if err != nil {
		return nil, fmt.Errorf("S3_ENDPOINT: %w", err)
	}
	signer, err := newClient(cfg, cfg.PublicEndpoint)
	if err != nil {
		return nil, fmt.Errorf("S3_PUBLIC_ENDPOINT: %w", err)
	}
	if cfg.CreateBucket {
		err := client.MakeBucket(ctx, cfg.Bucket, minio.MakeBucketOptions{Region: cfg.Region})
		// Another process can make it first.
		if exists, existsErr := client.BucketExists(ctx, cfg.Bucket); err != nil && !exists {
			return nil, fmt.Errorf("make bucket: %w", errors.Join(err, existsErr))
		}
	}
	return &S3{client: client, signer: signer, bucket: cfg.Bucket}, nil
}

// KeepsOldVersions reports whether the bucket keeps a copy of every file that we delete.
func (s *S3) KeepsOldVersions(ctx context.Context) (bool, error) {
	settings, err := s.client.GetBucketVersioning(ctx, s.bucket)
	return settings.Enabled(), err
}

// CheckVersions stops a service that would break the promise to delete files. Not every service
// or key can answer, so then it only says so.
func (s *S3) CheckVersions(ctx context.Context) error {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	keeps, err := s.KeepsOldVersions(ctx)
	if err != nil {
		slog.Warn("can't check that the bucket keeps no old versions of deleted files", "error", err)
		return nil
	}
	if keeps {
		return errors.New("the bucket has versioning on, so deleted files stay. Turn it off")
	}
	return nil
}

func newClient(cfg config.S3, endpoint string) (*minio.Client, error) {
	address, err := url.Parse(endpoint)
	if err != nil {
		return nil, err
	}
	if address.Host == "" || (address.Scheme != "http" && address.Scheme != "https") {
		return nil, errors.New("must start with http:// or https://")
	}
	return minio.New(address.Host, &minio.Options{
		Creds:  credentials.NewStaticV4(cfg.AccessKey, cfg.SecretKey, ""),
		Secure: address.Scheme == "https",
		// Set, so signing a URL never needs a request.
		Region: cfg.Region,
	})
}

// Put uploads in one request, so a stopped upload never leaves parts behind.
func (s *S3) Put(ctx context.Context, key string, content io.Reader, size int64, contentType string) error {
	_, err := s.client.PutObject(ctx, s.bucket, key, content, size, minio.PutObjectOptions{
		ContentType:      contentType,
		DisableMultipart: true,
	})
	return err
}

// Get writes the file to `to`.
func (s *S3) Get(ctx context.Context, key string, to io.Writer) error {
	object, err := s.client.GetObject(ctx, s.bucket, key, minio.GetObjectOptions{})
	if err != nil {
		return err
	}
	defer object.Close()
	_, err = io.Copy(to, object)
	return err
}

// List implements Store.
func (s *S3) List(ctx context.Context, prefix string) ([]string, error) {
	var keys []string
	err := s.each(ctx, prefix, func(object minio.ObjectInfo) { keys = append(keys, object.Key) })
	return keys, err
}

// Usage implements Store.
func (s *S3) Usage(ctx context.Context, prefix string) (Usage, error) {
	var usage Usage
	err := s.each(ctx, prefix, func(object minio.ObjectInfo) {
		usage.Files++
		usage.Bytes += object.Size
	})
	return usage, err
}

func (s *S3) each(ctx context.Context, prefix string, do func(minio.ObjectInfo)) error {
	options := minio.ListObjectsOptions{Prefix: prefix, Recursive: true}
	for object := range s.client.ListObjects(ctx, s.bucket, options) {
		if object.Err != nil {
			return object.Err
		}
		// Some services also list empty folders.
		if !strings.HasSuffix(object.Key, "/") {
			do(object)
		}
	}
	return ctx.Err()
}

// Delete implements Store.
func (s *S3) Delete(ctx context.Context, keys []string) error {
	var problems []error
	for _, key := range keys {
		if err := s.client.RemoveObject(ctx, s.bucket, key, minio.RemoveObjectOptions{}); err != nil {
			problems = append(problems, err)
		}
	}
	return errors.Join(problems...)
}

// SignedURL implements Store.
func (s *S3) SignedURL(ctx context.Context, key, fileName string, ttl time.Duration) (string, error) {
	params := url.Values{}
	params.Set("response-content-disposition",
		mime.FormatMediaType("attachment", map[string]string{"filename": fileName}))
	signed, err := s.signer.PresignedGetObject(ctx, s.bucket, key, ttl, params)
	if err != nil {
		return "", err
	}
	return signed.String(), nil
}
